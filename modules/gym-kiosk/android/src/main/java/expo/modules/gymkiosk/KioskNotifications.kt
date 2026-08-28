package expo.modules.gymkiosk

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Build
import android.provider.Settings

object KioskNotifications {
  /** Silent, ongoing: the rest countdown itself. */
  const val CHANNEL_REST = "gymgo_rest"
  /** Alarm-grade: fires the full-screen intent that takes the phone back. */
  const val CHANNEL_REST_END = "gymgo_rest_end"

  const val NOTIFICATION_REST = 4201
  const val NOTIFICATION_REST_END = 4202

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return

    if (manager.getNotificationChannel(CHANNEL_REST) == null) {
      val rest = NotificationChannel(
        CHANNEL_REST,
        "Temps de repos",
        NotificationManager.IMPORTANCE_LOW,
      ).apply {
        description = "Décompte du repos en cours"
        setShowBadge(false)
        enableVibration(false)
        setSound(null, null)
      }
      manager.createNotificationChannel(rest)
    }

    if (manager.getNotificationChannel(CHANNEL_REST_END) == null) {
      val end = NotificationChannel(
        CHANNEL_REST_END,
        "Fin du repos",
        NotificationManager.IMPORTANCE_HIGH,
      ).apply {
        description = "Rappelle la séance à l'écran à la fin du repos"
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 350, 200, 350)
        setBypassDnd(true)
        setSound(
          Settings.System.DEFAULT_ALARM_ALERT_URI,
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
      }
      manager.createNotificationChannel(end)
    }
  }

  /** PendingIntent that brings the app's own launcher activity back to the front. */
  fun launchAppIntent(context: Context): PendingIntent? {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: return null
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      0,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }
}
