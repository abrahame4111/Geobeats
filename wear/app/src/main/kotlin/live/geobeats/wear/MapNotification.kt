package live.geobeats.wear

import android.Manifest
import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.os.Process
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/**
 * The "Open map" notification: it carries the GeoBeats icon, stays until you clear it, tapping it
 * opens the map, and clearing it closes the app completely (see [ExitReceiver]) so nothing keeps
 * running and draining the battery.
 */
object MapNotification {
    private const val CHANNEL = "geobeats_open_map"
    const val ID = 1

    fun build(context: Context): Notification {
        val nm = context.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, "Open map", NotificationManager.IMPORTANCE_LOW)
        )
        val open = PendingIntent.getActivity(
            context, 0,
            Intent(context, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val exit = PendingIntent.getBroadcast(
            context, 1,
            Intent(context, ExitReceiver::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        return NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setLargeIcon(launcherIcon(context))
            .setContentTitle("Open map")
            .setContentIntent(open)
            // Clearing it (swipe or "clear all") closes the app.
            .setDeleteIntent(exit)
            // Deliberately NOT ongoing: it has to be clearable.
            .setOngoing(false)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    fun hasPermission(context: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED

    /** Posts (or refreshes) the notification. A no-op without notification permission. */
    fun post(context: Context) {
        if (!hasPermission(context)) return
        runCatching { context.getSystemService(NotificationManager::class.java).notify(ID, build(context)) }
    }

    /**
     * The GeoBeats globe on its own: a round, full-colour image with transparent corners (cut out of
     * the app icon), so no dark square shows behind it in the notification.
     */
    private fun launcherIcon(context: Context): Bitmap? = runCatching {
        BitmapFactory.decodeResource(context.resources, R.drawable.ic_globe)
    }.getOrNull()
}

/**
 * Runs when the "Open map" notification is cleared: stops the foreground service, removes the app's
 * screens and ends its process, so GeoBeats uses no battery until you open it again.
 */
class ExitReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        context.stopService(Intent(context, OngoingService::class.java))
        context.getSystemService(ActivityManager::class.java).appTasks.forEach { it.finishAndRemoveTask() }
        Process.killProcess(Process.myPid())
    }
}
