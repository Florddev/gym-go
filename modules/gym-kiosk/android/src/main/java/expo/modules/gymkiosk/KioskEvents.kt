package expo.modules.gymkiosk

import android.os.Bundle

/**
 * Bridge between the Android components that run without a JS context
 * (the foreground service, the alarm receiver) and the Expo module.
 *
 * The emitter is null whenever JS is not alive — that is expected, not an error:
 * the alarm still fires its full-screen notification, and the app rebuilds its
 * state from the database on next launch.
 */
object KioskEvents {
  @Volatile
  var emitter: ((String, Bundle) -> Unit)? = null

  fun send(name: String, payload: Bundle = Bundle()) {
    emitter?.invoke(name, payload)
  }

  const val ON_PIN_STATE_CHANGED = "onPinStateChanged"
  const val ON_REST_FINISHED = "onRestFinished"
  const val ON_REST_ADJUSTED = "onRestAdjusted"
  const val ON_REST_SKIPPED = "onRestSkipped"
}
