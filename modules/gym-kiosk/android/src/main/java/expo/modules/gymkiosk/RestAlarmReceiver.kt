package expo.modules.gymkiosk

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * Fires when rest is over.
 *
 * This is the answer to the hardest constraint of the whole app: since Android 10
 * a backgrounded app cannot start an activity on its own. So the app behaves like
 * an alarm clock — a high-importance notification carrying a full-screen intent,
 * which the system is allowed to expand into the activity even over the lock screen.
 */
class RestAlarmReceiver : BroadcastReceiver() {

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != ACTION_REST_ELAPSED) return

    // Drop the ongoing countdown notification before showing the end-of-rest one.
    runCatching { context.stopService(Intent(context, RestTimerService::class.java)) }
    fireRestEnded(context)
  }

  companion object {
    const val ACTION_REST_ELAPSED = "expo.modules.gymkiosk.REST_ELAPSED"

    fun fireRestEnded(context: Context) {
      KioskNotifications.ensureChannels(context)
      KioskEvents.send(KioskEvents.ON_REST_FINISHED)

      val launchIntent = KioskNotifications.launchAppIntent(context)

      val builder = NotificationCompat.Builder(context, KioskNotifications.CHANNEL_REST_END)
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle("Repos terminé")
        .setContentText("Retour à la séance")
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setAutoCancel(true)

      launchIntent?.let {
        builder.setContentIntent(it)
        // `true` marks it as a high-priority interruption, like an incoming call.
        builder.setFullScreenIntent(it, true)
      }

      runCatching {
        NotificationManagerCompat.from(context)
          .notify(KioskNotifications.NOTIFICATION_REST_END, builder.build())
      }

      // Second path: the overlay permission also grants background activity starts,
      // which covers devices where full-screen intents were denied.
      if (Settings.canDrawOverlays(context)) {
        runCatching {
          context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
            it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            context.startActivity(it)
          }
        }
      }
    }
  }
}
