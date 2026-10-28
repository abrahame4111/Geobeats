package live.geobeats.app

import android.media.MediaRecorder
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

/** Records short AAC/m4a clips for Song Radar. JS: NativeModules.GeoBeatsRecorder.start() / stop(). */
class AudioRecorderModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  private var recorder: MediaRecorder? = null
  private var file: File? = null

  override fun getName() = "GeoBeatsRecorder"

  @ReactMethod
  fun start(promise: Promise) {
    try {
      release()
      val out = File(reactContext.cacheDir, "radar.m4a").also { it.delete() }
      val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(reactContext) else @Suppress("DEPRECATION") MediaRecorder()
      r.setAudioSource(MediaRecorder.AudioSource.MIC)
      r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
      r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
      r.setAudioSamplingRate(44100)
      r.setAudioEncodingBitRate(128000)
      r.setOutputFile(out.absolutePath)
      r.prepare()
      r.start()
      recorder = r
      file = out
      promise.resolve(out.absolutePath)
    } catch (e: Exception) {
      release()
      promise.reject("E_RECORD_START", e.message, e)
    }
  }

  /** Resolves with a file:// URI of the finished clip. */
  @ReactMethod
  fun stop(promise: Promise) {
    val out = file
    try {
      recorder?.stop()
      release()
      if (out == null || !out.exists()) promise.reject("E_RECORD_STOP", "No audio captured")
      else promise.resolve("file://" + out.absolutePath)
    } catch (e: Exception) {
      release()
      promise.reject("E_RECORD_STOP", e.message, e)
    }
  }

  private fun release() {
    try { recorder?.release() } catch (_: Exception) {}
    recorder = null
  }
}
