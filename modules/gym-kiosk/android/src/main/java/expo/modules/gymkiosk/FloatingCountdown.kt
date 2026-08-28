package expo.modules.gymkiosk

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import android.widget.TextView
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * A draggable countdown bubble drawn above other apps during rest.
 *
 * This is the feature that actually addresses the real problem: not using the
 * phone during a set (rare), but the scroll that silently stretches a 90-second
 * rest into six minutes. Seeing the countdown everywhere beats locking the phone.
 */
class FloatingCountdown(private val context: Context) {

  private var windowManager: WindowManager? = null
  private var bubble: TextView? = null
  private var layoutParams: WindowManager.LayoutParams? = null
  private var endsAtMillis: Long = 0L

  private val handler = Handler(Looper.getMainLooper())
  private val ticker = object : Runnable {
    override fun run() {
      render()
      handler.postDelayed(this, 500)
    }
  }

  fun isSupported(): Boolean = Settings.canDrawOverlays(context)

  @SuppressLint("ClickableViewAccessibility")
  fun show(endsAt: Long) {
    endsAtMillis = endsAt
    if (!isSupported()) return
    if (bubble != null) {
      render()
      return
    }

    val manager = context.getSystemService(WindowManager::class.java) ?: return
    windowManager = manager

    val density = context.resources.displayMetrics.density
    fun dp(value: Int) = (value * density).roundToInt()

    val view = TextView(context).apply {
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
      gravity = Gravity.CENTER
      setPadding(dp(18), dp(12), dp(18), dp(12))
      background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(24).toFloat()
        setColor(Color.parseColor("#E60D1522"))
        setStroke(dp(1), Color.parseColor("#4C9AFF"))
      }
    }

    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      android.graphics.PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = dp(16)
      y = dp(120)
    }

    var startX = 0
    var startY = 0
    var touchX = 0f
    var touchY = 0f
    var dragged = false

    view.setOnTouchListener { _, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          startX = params.x
          startY = params.y
          touchX = event.rawX
          touchY = event.rawY
          dragged = false
          true
        }

        MotionEvent.ACTION_MOVE -> {
          val dx = event.rawX - touchX
          val dy = event.rawY - touchY
          if (abs(dx) > dp(6) || abs(dy) > dp(6)) dragged = true
          params.x = startX + dx.roundToInt()
          params.y = startY + dy.roundToInt()
          runCatching { manager.updateViewLayout(view, params) }
          true
        }

        MotionEvent.ACTION_UP -> {
          if (!dragged) {
            // Tap returns to the session.
            runCatching { KioskNotifications.launchAppIntent(context)?.send() }
          }
          true
        }

        else -> false
      }
    }

    runCatching { manager.addView(view, params) }
      .onSuccess {
        bubble = view
        layoutParams = params
        render()
        handler.post(ticker)
      }
  }

  fun updateDeadline(endsAt: Long) {
    endsAtMillis = endsAt
    render()
  }

  fun hide() {
    handler.removeCallbacks(ticker)
    val view = bubble ?: return
    runCatching { windowManager?.removeView(view) }
    bubble = null
    layoutParams = null
  }

  private fun render() {
    val view = bubble ?: return
    val remainingMs = (endsAtMillis - System.currentTimeMillis()).coerceAtLeast(0L)
    val totalSeconds = (remainingMs / 1000.0).toLong()
    val minutes = totalSeconds / 60
    val seconds = totalSeconds % 60
    view.text = String.format("%d:%02d", minutes, seconds)
  }
}
