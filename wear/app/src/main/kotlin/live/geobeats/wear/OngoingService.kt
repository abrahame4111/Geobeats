package live.geobeats.wear

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import androidx.core.content.ContextCompat

/**
 * Keeps GeoBeats running (so it can keep your spot on the map) while the "Open map" notification is
 * showing. That notification can be cleared: clearing it runs [ExitReceiver], which stops this
 * service and closes the app, so nothing keeps draining the battery.
 */
class OngoingService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForeground(MapNotification.ID, MapNotification.build(this), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
        return START_STICKY
    }

    companion object {
        /** Needs the location permission first (a location-type foreground service requires it). */
        fun start(context: Context) {
            runCatching { ContextCompat.startForegroundService(context, Intent(context, OngoingService::class.java)) }
        }
    }
}
