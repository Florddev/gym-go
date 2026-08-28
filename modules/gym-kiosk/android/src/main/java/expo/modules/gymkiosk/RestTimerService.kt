package expo.modules.gymkiosk

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * Keeps the rest countdown alive and visible while the phone is back in the
 * user's hands. The notification uses a countdown chronometer, so it stays
 * accurate without the service ticking every second.
 */
class RestTimerService : Service() {

  private var endsAtMillis: Long = 0L
  private var label: String = ""
  private val overlay by lazy { FloatingCountdown(this) }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_START -> {
        endsAtMillis = intent.getLongExtra(EXTRA_ENDS_AT, 0L)
        label = intent.getStringExtra(EXTRA_LABEL).orEmpty()
        KioskNotifications.ensureChannels(this)
        RestScheduler.schedule(this, endsAtMillis)
        startInForeground()
        if (intent.getBooleanExtra(EXTRA_SHOW_BUBBLE, false)) overlay.show(endsAtMillis)
      }

      ACTION_ADJUST -> {
        val deltaSec = intent.getIntExtra(EXTRA_DELTA_SEC, 0)
        endsAtMillis = maxOf(System.currentTimeMillis() + MIN_REMAINING_MS, endsAtMillis + deltaSec * 1000L)
        RestScheduler.schedule(this, endsAtMillis)
        startInForeground()
        overlay.updateDeadline(endsAtMillis)
        KioskEvents.send(
          KioskEvents.ON_REST_ADJUSTED,
          Bundle().apply { putDouble("endsAt", endsAtMillis.toDouble()) },
        )
      }

      ACTION_SKIP -> {
        RestScheduler.cancel(this)
        KioskEvents.send(KioskEvents.ON_REST_SKIPPED)
        RestAlarmReceiver.fireRestEnded(this)
        stopSelf()
        return START_NOT_STICKY
      }

      ACTION_STOP -> {
        RestScheduler.cancel(this)
        stopSelf()
        return START_NOT_STICKY
      }
    }

    // Do not resurrect with a stale deadline if the process is killed.
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    overlay.hide()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    super.onDestroy()
  }

  private fun startInForeground() {
    val notification = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      ServiceCompat.startForeground(
        this,
        KioskNotifications.NOTIFICATION_REST,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
      )
    } else {
      startForeground(KioskNotifications.NOTIFICATION_REST, notification)
    }
  }

  private fun action(actionName: String, deltaSec: Int = 0): PendingIntent {
    val intent = Intent(this, RestTimerService::class.java).apply {
      action = actionName
      if (deltaSec != 0) putExtra(EXTRA_DELTA_SEC, deltaSec)
    }
    return PendingIntent.getService(
      this,
      actionName.hashCode() + deltaSec,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun buildNotification(): Notification {
    val builder = NotificationCompat.Builder(this, KioskNotifications.CHANNEL_REST)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("Repos en cours")
      .setContentText(label.ifEmpty { "Prochaine série bientôt" })
      .setOngoing(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setWhen(endsAtMillis)
      .addAction(0, "+30 s", action(ACTION_ADJUST, 30))
      .addAction(0, "Passer", action(ACTION_SKIP))

    KioskNotifications.launchAppIntent(this)?.let { builder.setContentIntent(it) }
    return builder.build()
  }

  companion object {
    const val ACTION_START = "expo.modules.gymkiosk.REST_START"
    const val ACTION_ADJUST = "expo.modules.gymkiosk.REST_ADJUST"
    const val ACTION_SKIP = "expo.modules.gymkiosk.REST_SKIP"
    const val ACTION_STOP = "expo.modules.gymkiosk.REST_STOP"

    const val EXTRA_ENDS_AT = "endsAt"
    const val EXTRA_LABEL = "label"
    const val EXTRA_DELTA_SEC = "deltaSec"
    const val EXTRA_SHOW_BUBBLE = "showBubble"

    private const val MIN_REMAINING_MS = 5_000L

    fun start(context: Context, endsAtMillis: Long, label: String, showBubble: Boolean) {
      val intent = Intent(context, RestTimerService::class.java).apply {
        action = ACTION_START
        putExtra(EXTRA_ENDS_AT, endsAtMillis)
        putExtra(EXTRA_LABEL, label)
        putExtra(EXTRA_SHOW_BUBBLE, showBubble)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    fun stop(context: Context) {
      RestScheduler.cancel(context)
      context.startService(Intent(context, RestTimerService::class.java).apply { action = ACTION_STOP })
    }
  }
}
