package com.mazharansari.locallab.tts

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.util.Locale
import java.util.UUID

class LocalTtsModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var ready = false
    private var mediaPlayer: MediaPlayer? = null
    private val pendingInitCallbacks = mutableListOf<(Boolean) -> Unit>()

    override fun getName(): String = "LocalTtsModule"

    private fun emit(eventName: String, status: String) {
        val map = Arguments.createMap().apply {
            putString("status", status)
        }
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, map)
    }

    override fun onInit(status: Int) {
        ready = status == TextToSpeech.SUCCESS
        if (ready) {
            tts?.language = Locale.US
            tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) = emit("LocalTtsState", "speaking")
                override fun onDone(utteranceId: String?) = emit("LocalTtsState", "idle")
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) = emit("LocalTtsState", "error")
            })
        }
        val list = pendingInitCallbacks.toList()
        pendingInitCallbacks.clear()
        list.forEach { it(ready) }
    }

    private fun ensureTts(callback: (Boolean) -> Unit) {
        if (tts != null && ready) {
            callback(true)
            return
        }
        pendingInitCallbacks.add(callback)
        if (tts == null) {
            tts = TextToSpeech(reactApplicationContext, this)
        }
    }

    @ReactMethod
    fun speakSystem(text: String, rate: Double, promise: Promise) {
        ensureTts { ok ->
            if (!ok || tts == null) {
                promise.reject("TTS_UNAVAILABLE", "On-device system TTS is unavailable")
                return@ensureTts
            }
            tts?.setSpeechRate(rate.toFloat().coerceIn(0.5f, 2.0f))
            val id = UUID.randomUUID().toString()
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, id)
            promise.resolve(true)
        }
    }

    @ReactMethod
    fun playWavFile(path: String, promise: Promise) {
        try {
            stopInternal()
            val file = File(path.removePrefix("file://"))
            if (!file.exists()) {
                promise.reject("AUDIO_MISSING", "Audio file not found")
                return
            }
            val mp = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                setDataSource(file.absolutePath)
                setOnCompletionListener {
                    emit("LocalTtsState", "idle")
                    it.release()
                    if (mediaPlayer === it) mediaPlayer = null
                }
                setOnErrorListener { player, _, _ ->
                    emit("LocalTtsState", "error")
                    player.release()
                    if (mediaPlayer === player) mediaPlayer = null
                    true
                }
                prepare()
                start()
            }
            mediaPlayer = mp
            emit("LocalTtsState", "speaking")
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("PLAY_ERROR", e.message, e)
        }
    }

    private fun stopInternal() {
        runCatching { tts?.stop() }
        runCatching {
            mediaPlayer?.stop()
            mediaPlayer?.release()
        }
        mediaPlayer = null
        emit("LocalTtsState", "idle")
    }

    @ReactMethod
    fun stop(promise: Promise) {
        stopInternal()
        promise.resolve(true)
    }

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        stopInternal()
        runCatching { tts?.shutdown() }
        tts = null
    }
}
