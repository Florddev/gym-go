package expo.modules.gymkiosk

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/**
 * The safety net behind the rest countdown.
 *
 * The foreground service keeps the process alive and draws the countdown, but the
 * alarm is what actually guarantees the end of rest fires — even in Doze, even if
 * the service was killed by an aggressive OEM battery manager.
 */
object RestScheduler {
  private const val REQUEST_CODE = 4210

  private fun pendingIntent(context: Context): PendingIntent {
    val intent = Intent(context, RestAlarmReceiver::class.java).apply {
      action = RestAlarmReceiver.ACTION_REST_ELAPSED
    }
    return PendingIntent.getBroadcast(
      context,
      REQUEST_CODE,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  fun canScheduleExact(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val manager = context.getSystemService(AlarmManager::class.java) ?: return false
    return manager.canScheduleExactAlarms()
  }

  fun schedule(context: Context, endsAtMillis: Long) {
    val manager = context.getSystemService(AlarmManager::class.java) ?: return
    val operation = pendingIntent(context)

    if (canScheduleExact(context)) {
      manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAtMillis, operation)
    } else {
      // Degraded but still functional: the OS may delay it by a few minutes.
      manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAtMillis, operation)
    }
  }

  fun cancel(context: Context) {
    val manager = context.getSystemService(AlarmManager::class.java) ?: return
    manager.cancel(pendingIntent(context))
  }
}
