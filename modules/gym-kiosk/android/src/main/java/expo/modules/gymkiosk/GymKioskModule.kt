package expo.modules.gymkiosk

import android.app.Activity
import android.app.ActivityManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.WindowManager
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MissingActivityException :
  CodedException("ERR_NO_ACTIVITY", "Aucune activité au premier plan", null)

class GymKioskModule : Module() {

  /** What the app *wants*; compared against the real state to detect a manual unpin. */
  private var pinningIntended = false

  private val context: Context
    get() = appContext.reactContext ?: throw MissingActivityException()

  private val activity: Activity
    get() = appContext.activityProvider?.currentActivity ?: throw MissingActivityException()

  override fun definition() = ModuleDefinition {
    Name("GymKiosk")

    Events(
      KioskEvents.ON_PIN_STATE_CHANGED,
      KioskEvents.ON_REST_FINISHED,
      KioskEvents.ON_REST_ADJUSTED,
      KioskEvents.ON_REST_SKIPPED,
    )

    OnCreate {
      KioskNotifications.ensureChannels(context)
      KioskEvents.emitter = { name, payload -> runCatching { sendEvent(name, payload) } }
    }

    OnDestroy {
      KioskEvents.emitter = null
    }

    // Leaving the app while pinning was meant to be active can only mean the user
    // escaped with the back+overview gesture.
    OnActivityEntersBackground {
      if (pinningIntended && readPinState() == "none") {
        pinningIntended = false
        KioskEvents.send(
          KioskEvents.ON_PIN_STATE_CHANGED,
          Bundle().apply { putString("state", "none") },
        )
      }
    }

    OnActivityEntersForeground {
      KioskEvents.send(
        KioskEvents.ON_PIN_STATE_CHANGED,
        Bundle().apply { putString("state", readPinState()) },
      )
    }

    // -- Locking ------------------------------------------------------------

    Function("isPinningAvailable") {
      appContext.reactContext?.getSystemService(ActivityManager::class.java) != null
    }

    Function("getPinState") { readPinState() }

    AsyncFunction("startPinning") { promise: Promise ->
      val current = activity
      current.runOnUiThread {
        try {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            current.setShowWhenLocked(true)
            current.setTurnScreenOn(true)
          }
          current.startLockTask()
          pinningIntended = true
          promise.resolve(readPinState())
        } catch (e: Throwable) {
          pinningIntended = false
          promise.reject("ERR_PIN_FAILED", e.message ?: "startLockTask a échoué", e)
        }
      }
    }

    AsyncFunction("stopPinning") { promise: Promise ->
      val current = activity
      current.runOnUiThread {
        try {
          pinningIntended = false
          if (readPinState() != "none") current.stopLockTask()
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            current.setShowWhenLocked(false)
            current.setTurnScreenOn(false)
          }
          promise.resolve(readPinState())
        } catch (e: Throwable) {
          promise.reject("ERR_UNPIN_FAILED", e.message ?: "stopLockTask a échoué", e)
        }
      }
    }

    // -- Session environment -------------------------------------------------

    Function("setImmersive") { enabled: Boolean ->
      val current = activity
      current.runOnUiThread {
        val window = current.window
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        if (enabled) {
          controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
          controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
          controller.show(WindowInsetsCompat.Type.systemBars())
        }
      }
    }

    Function("setKeepAwake") { enabled: Boolean ->
      val current = activity
      current.runOnUiThread {
        if (enabled) {
          current.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
          current.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
      }
    }

    Function("setDoNotDisturb") { enabled: Boolean ->
      val manager = context.getSystemService(NotificationManager::class.java)
      if (manager == null || !manager.isNotificationPolicyAccessGranted) {
        false
      } else {
        manager.setInterruptionFilter(
          if (enabled) NotificationManager.INTERRUPTION_FILTER_PRIORITY
          else NotificationManager.INTERRUPTION_FILTER_ALL,
        )
        true
      }
    }

    // -- Rest timer ----------------------------------------------------------

    Function("startRestTimer") { endsAt: Double, label: String, showBubble: Boolean ->
      RestTimerService.start(context, endsAt.toLong(), label, showBubble)
    }

    Function("adjustRestTimer") { deltaSec: Int ->
      context.startService(
        Intent(context, RestTimerService::class.java).apply {
          action = RestTimerService.ACTION_ADJUST
          putExtra(RestTimerService.EXTRA_DELTA_SEC, deltaSec)
        },
      )
    }

    Function("cancelRestTimer") {
      RestTimerService.stop(context)
      NotificationManagerCompat.from(context).cancel(KioskNotifications.NOTIFICATION_REST_END)
    }

    // -- Permissions ---------------------------------------------------------

    Function("getPermissionStatus") {
      val notificationManager = context.getSystemService(NotificationManager::class.java)
      mapOf(
        "notifications" to NotificationManagerCompat.from(context).areNotificationsEnabled(),
        "exactAlarm" to RestScheduler.canScheduleExact(context),
        "fullScreenIntent" to canUseFullScreenIntent(notificationManager),
        "overlay" to Settings.canDrawOverlays(context),
        "dnd" to (notificationManager?.isNotificationPolicyAccessGranted ?: false),
      )
    }

    Function("openPermissionSettings") { kind: String ->
      val intent = settingsIntentFor(kind) ?: return@Function false
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      runCatching { context.startActivity(intent) }.isSuccess
    }
  }

  private fun readPinState(): String {
    val manager = appContext.reactContext?.getSystemService(ActivityManager::class.java)
      ?: return "none"
    return when (manager.lockTaskModeState) {
      ActivityManager.LOCK_TASK_MODE_PINNED -> "pinned"
      ActivityManager.LOCK_TASK_MODE_LOCKED -> "locked"
      else -> "none"
    }
  }

  private fun canUseFullScreenIntent(manager: NotificationManager?): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return true
    return manager?.canUseFullScreenIntent() ?: false
  }

  private fun settingsIntentFor(kind: String): Intent? {
    val packageUri = Uri.parse("package:${context.packageName}")
    return when (kind) {
      "exactAlarm" ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, packageUri)
        } else null

      "fullScreenIntent" ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, packageUri)
        } else null

      "overlay" -> Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, packageUri)

      "dnd" -> Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)

      "notifications" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      }

      // No public deep link to the screen-pinning toggle; security settings is the closest.
      "screenPinning" -> Intent(Settings.ACTION_SECURITY_SETTINGS)

      else -> null
    }
  }
}
