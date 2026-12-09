package com.mazharansari.locallab.imagetools

import android.content.ContentValues
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.max
import kotlin.math.min

class ImageToolsModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun getName(): String = "ImageToolsModule"

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        scope.cancel()
    }

    private fun normalizePath(uriOrPath: String): String {
        return if (uriOrPath.startsWith("file://")) {
            Uri.parse(uriOrPath).path ?: uriOrPath.removePrefix("file://")
        } else {
            uriOrPath
        }
    }

    private fun decodeBitmapWithExif(uriOrPath: String, maxDim: Int = 0): Bitmap {
        val clean = normalizePath(uriOrPath)
        val rawBitmap = if (uriOrPath.startsWith("content://")) {
            reactApplicationContext.contentResolver.openInputStream(Uri.parse(uriOrPath))?.use {
                BitmapFactory.decodeStream(it)
            } ?: throw IllegalArgumentException("Could not open image URI")
        } else {
            val opts = BitmapFactory.Options()
            if (maxDim > 0) {
                opts.inJustDecodeBounds = true
                BitmapFactory.decodeFile(clean, opts)
                var sample = 1
                while (opts.outWidth / sample > maxDim * 2 || opts.outHeight / sample > maxDim * 2) {
                    sample *= 2
                }
                opts.inJustDecodeBounds = false
                opts.inSampleSize = sample
            }
            BitmapFactory.decodeFile(clean, opts)
                ?: throw IllegalArgumentException("Could not decode image: $clean")
        }

        val rotation = try {
            if (!uriOrPath.startsWith("content://")) {
                when (ExifInterface(clean).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
                    ExifInterface.ORIENTATION_ROTATE_90 -> 90f
                    ExifInterface.ORIENTATION_ROTATE_180 -> 180f
                    ExifInterface.ORIENTATION_ROTATE_270 -> 270f
                    else -> 0f
                }
            } else 0f
        } catch (_: Exception) {
            0f
        }

        val oriented = if (rotation != 0f) {
            val m = Matrix().apply { postRotate(rotation) }
            val rotated = Bitmap.createBitmap(rawBitmap, 0, 0, rawBitmap.width, rawBitmap.height, m, true)
            if (rotated != rawBitmap) rawBitmap.recycle()
            rotated
        } else {
            rawBitmap
        }

        if (maxDim > 0 && (oriented.width > maxDim || oriented.height > maxDim)) {
            val scale = min(maxDim.toFloat() / oriented.width, maxDim.toFloat() / oriented.height)
            val nw = max(1, (oriented.width * scale).toInt())
            val nh = max(1, (oriented.height * scale).toInt())
            val scaled = Bitmap.createScaledBitmap(oriented, nw, nh, true)
            if (scaled != oriented) oriented.recycle()
            return scaled
        }
        return oriented
    }

    @ReactMethod
    fun getImageDimensions(uriOrPath: String, promise: Promise) {
        scope.launch {
            try {
                val bmp = decodeBitmapWithExif(uriOrPath, 0)
                val map = Arguments.createMap().apply {
                    putInt("width", bmp.width)
                    putInt("height", bmp.height)
                }
                bmp.recycle()
                promise.resolve(map)
            } catch (e: Exception) {
                promise.reject("IMG_DIM_ERROR", e.message, e)
            }
        }
    }

    /**
     * Decodes image, resizes to targetWidth x targetHeight, and writes NCHW float32
     * normalized tensor ((pixel/255 - mean) / std) to outBinPath.
     */
    @ReactMethod
    fun preprocessNchwFloat32(
        uriOrPath: String,
        targetWidth: Int,
        targetHeight: Int,
        meanR: Double,
        meanG: Double,
        meanB: Double,
        stdR: Double,
        stdG: Double,
        stdB: Double,
        outBinPath: String,
        promise: Promise,
    ) {
        scope.launch {
            try {
                val orig = decodeBitmapWithExif(uriOrPath, 2048)
                val origW = orig.width
                val origH = orig.height
                val resized = if (origW == targetWidth && origH == targetHeight) {
                    orig
                } else {
                    Bitmap.createScaledBitmap(orig, targetWidth, targetHeight, true).also {
                        if (it != orig) orig.recycle()
                    }
                }

                val count = targetWidth * targetHeight
                val pixels = IntArray(count)
                resized.getPixels(pixels, 0, targetWidth, 0, 0, targetWidth, targetHeight)
                resized.recycle()

                val byteBuffer = ByteBuffer.allocateDirect(count * 3 * 4).order(ByteOrder.LITTLE_ENDIAN)
                val floatBuf = byteBuffer.asFloatBuffer()

                val mR = meanR.toFloat()
                val mG = meanG.toFloat()
                val mB = meanB.toFloat()
                val sR = stdR.toFloat()
                val sG = stdG.toFloat()
                val sB = stdB.toFloat()

                // NCHW layout: all R, then all G, then all B
                for (i in 0 until count) {
                    val r = ((pixels[i] shr 16) and 0xFF) / 255.0f
                    floatBuf.put(i, (r - mR) / sR)
                }
                for (i in 0 until count) {
                    val g = ((pixels[i] shr 8) and 0xFF) / 255.0f
                    floatBuf.put(count + i, (g - mG) / sG)
                }
                for (i in 0 until count) {
                    val b = (pixels[i] and 0xFF) / 255.0f
                    floatBuf.put(2 * count + i, (b - mB) / sB)
                }

                val outFile = File(normalizePath(outBinPath))
                outFile.parentFile?.mkdirs()
                FileOutputStream(outFile).use { fos ->
                    byteBuffer.rewind()
                    val arr = ByteArray(byteBuffer.remaining())
                    byteBuffer.get(arr)
                    fos.write(arr)
                }

                val res = Arguments.createMap().apply {
                    putInt("origWidth", origW)
                    putInt("origHeight", origH)
                    putInt("width", targetWidth)
                    putInt("height", targetHeight)
                    putString("binPath", outFile.absolutePath)
                }
                promise.resolve(res)
            } catch (e: Exception) {
                promise.reject("PREPROCESS_ERROR", e.message, e)
            }
        }
    }

    /**
     * Reads float32 mask [maskWidth * maskHeight], normalizes min-max if needed,
     * scales mask to original image size, and composites transparent or white-bg PNG.
     */
    @ReactMethod
    fun applyMaskAndSavePng(
        origUriOrPath: String,
        maskBinPath: String,
        maskWidth: Int,
        maskHeight: Int,
        normalizeMinMax: Boolean,
        whiteBg: Boolean,
        outPngPath: String,
        promise: Promise,
    ) {
        scope.launch {
            try {
                val orig = decodeBitmapWithExif(origUriOrPath, 2048)
                val origW = orig.width
                val origH = orig.height

                val maskFile = File(normalizePath(maskBinPath))
                val bytes = FileInputStream(maskFile).use { it.readBytes() }
                val fb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer()
                val maskCount = maskWidth * maskHeight
                val rawMask = FloatArray(maskCount)
                fb.get(rawMask, 0, min(maskCount, fb.remaining()))

                var minV = Float.POSITIVE_INFINITY
                var maxV = Float.NEGATIVE_INFINITY
                if (normalizeMinMax) {
                    for (v in rawMask) {
                        if (v < minV) minV = v
                        if (v > maxV) maxV = v
                    }
                }
                val denom = if (normalizeMinMax && maxV > minV) (maxV - minV) else 1f

                val maskPixels = IntArray(maskCount)
                for (i in 0 until maskCount) {
                    val norm = if (normalizeMinMax) ((rawMask[i] - minV) / denom) else rawMask[i]
                    val alpha = (norm.coerceIn(0f, 1f) * 255f + 0.5f).toInt().coerceIn(0, 255)
                    maskPixels[i] = (alpha shl 24)
                }
                val smallMaskBmp = Bitmap.createBitmap(maskPixels, maskWidth, maskHeight, Bitmap.Config.ARGB_8888)
                val fullMaskBmp = if (maskWidth == origW && maskHeight == origH) {
                    smallMaskBmp
                } else {
                    Bitmap.createScaledBitmap(smallMaskBmp, origW, origH, true).also {
                        if (it != smallMaskBmp) smallMaskBmp.recycle()
                    }
                }

                val total = origW * origH
                val srcPixels = IntArray(total)
                val scaledMaskPixels = IntArray(total)
                orig.getPixels(srcPixels, 0, origW, 0, 0, origW, origH)
                fullMaskBmp.getPixels(scaledMaskPixels, 0, origW, 0, 0, origW, origH)
                orig.recycle()
                fullMaskBmp.recycle()

                val outPixels = IntArray(total)
                for (i in 0 until total) {
                    val a = (scaledMaskPixels[i] ushr 24) and 0xFF
                    val r = (srcPixels[i] shr 16) and 0xFF
                    val g = (srcPixels[i] shr 8) and 0xFF
                    val b = srcPixels[i] and 0xFF
                    if (whiteBg) {
                        val af = a / 255f
                        val inv = 1f - af
                        val rr = (r * af + 255f * inv + 0.5f).toInt().coerceIn(0, 255)
                        val gg = (g * af + 255f * inv + 0.5f).toInt().coerceIn(0, 255)
                        val bb = (b * af + 255f * inv + 0.5f).toInt().coerceIn(0, 255)
                        outPixels[i] = (0xFF shl 24) or (rr shl 16) or (gg shl 8) or bb
                    } else {
                        outPixels[i] = (a shl 24) or (r shl 16) or (g shl 8) or b
                    }
                }

                val outBmp = Bitmap.createBitmap(origW, origH, Bitmap.Config.ARGB_8888)
                outBmp.setPixels(outPixels, 0, origW, 0, 0, origW, origH)
                val outFile = File(normalizePath(outPngPath))
                outFile.parentFile?.mkdirs()
                FileOutputStream(outFile).use { out ->
                    outBmp.compress(Bitmap.CompressFormat.PNG, 100, out)
                }
                outBmp.recycle()

                val res = Arguments.createMap().apply {
                    putString("path", outFile.absolutePath)
                    putInt("width", origW)
                    putInt("height", origH)
                }
                promise.resolve(res)
            } catch (e: Exception) {
                promise.reject("MASK_APPLY_ERROR", e.message, e)
            }
        }
    }

    /**
     * Prepare an image capped to maxInputDim (e.g. 512px) for mobile Real-ESRGAN upscaling,
     * returning NCHW float32 [0..1] binary path and input dimensions.
     */
    @ReactMethod
    fun prepareForUpscale(uriOrPath: String, maxInputDim: Int, outBinPath: String, promise: Promise) {
        scope.launch {
            try {
                val bmp = decodeBitmapWithExif(uriOrPath, maxInputDim)
                val w = bmp.width
                val h = bmp.height
                val count = w * h
                val pixels = IntArray(count)
                bmp.getPixels(pixels, 0, w, 0, 0, w, h)
                bmp.recycle()

                val byteBuffer = ByteBuffer.allocateDirect(count * 3 * 4).order(ByteOrder.LITTLE_ENDIAN)
                val floatBuf = byteBuffer.asFloatBuffer()
                for (i in 0 until count) {
                    floatBuf.put(i, ((pixels[i] shr 16) and 0xFF) / 255.0f)
                    floatBuf.put(count + i, ((pixels[i] shr 8) and 0xFF) / 255.0f)
                    floatBuf.put(2 * count + i, (pixels[i] and 0xFF) / 255.0f)
                }

                val outFile = File(normalizePath(outBinPath))
                outFile.parentFile?.mkdirs()
                FileOutputStream(outFile).use { fos ->
                    byteBuffer.rewind()
                    val arr = ByteArray(byteBuffer.remaining())
                    byteBuffer.get(arr)
                    fos.write(arr)
                }

                val res = Arguments.createMap().apply {
                    putInt("width", w)
                    putInt("height", h)
                    putString("binPath", outFile.absolutePath)
                }
                promise.resolve(res)
            } catch (e: Exception) {
                promise.reject("UPSCALE_PREP_ERROR", e.message, e)
            }
        }
    }

    /**
     * Reads NCHW float32 RGB [0..1] output from Real-ESRGAN, optionally downscales 4x -> 2x,
     * and writes final PNG.
     */
    @ReactMethod
    fun saveUpscaledRgbPng(
        rgbBinPath: String,
        width: Int,
        height: Int,
        finalScaleDivider: Int,
        outPngPath: String,
        promise: Promise,
    ) {
        scope.launch {
            try {
                val bytes = FileInputStream(File(normalizePath(rgbBinPath))).use { it.readBytes() }
                val fb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer()
                val count = width * height
                val floats = FloatArray(count * 3)
                fb.get(floats, 0, min(floats.size, fb.remaining()))

                val pixels = IntArray(count)
                for (i in 0 until count) {
                    val r = (floats[i].coerceIn(0f, 1f) * 255f + 0.5f).toInt().coerceIn(0, 255)
                    val g = (floats[count + i].coerceIn(0f, 1f) * 255f + 0.5f).toInt().coerceIn(0, 255)
                    val b = (floats[2 * count + i].coerceIn(0f, 1f) * 255f + 0.5f).toInt().coerceIn(0, 255)
                    pixels[i] = (0xFF shl 24) or (r shl 16) or (g shl 8) or b
                }

                var bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                bmp.setPixels(pixels, 0, width, 0, 0, width, height)
                if (finalScaleDivider > 1) {
                    val nw = max(1, width / finalScaleDivider)
                    val nh = max(1, height / finalScaleDivider)
                    val scaled = Bitmap.createScaledBitmap(bmp, nw, nh, true)
                    if (scaled != bmp) bmp.recycle()
                    bmp = scaled
                }

                val outFile = File(normalizePath(outPngPath))
                outFile.parentFile?.mkdirs()
                FileOutputStream(outFile).use { out ->
                    bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
                }
                val finalW = bmp.width
                val finalH = bmp.height
                bmp.recycle()

                val res = Arguments.createMap().apply {
                    putString("path", outFile.absolutePath)
                    putInt("width", finalW)
                    putInt("height", finalH)
                }
                promise.resolve(res)
            } catch (e: Exception) {
                promise.reject("UPSCALE_SAVE_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun saveToGallery(filePath: String, displayName: String, promise: Promise) {
        scope.launch {
            try {
                val src = File(normalizePath(filePath))
                if (!src.exists()) {
                    promise.reject("GALLERY_MISSING", "Image file not found")
                    return@launch
                }
                val resolver = reactApplicationContext.contentResolver
                val name = if (displayName.endsWith(".png")) displayName else "$displayName.png"
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.Images.Media.DISPLAY_NAME, name)
                        put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                        put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/LocalLab")
                        put(MediaStore.Images.Media.IS_PENDING, 1)
                    }
                    val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                        ?: throw IllegalStateException("MediaStore insert failed")
                    resolver.openOutputStream(uri)?.use { out ->
                        src.inputStream().use { it.copyTo(out) }
                    }
                    values.clear()
                    values.put(MediaStore.Images.Media.IS_PENDING, 0)
                    resolver.update(uri, values, null, null)
                    promise.resolve(uri.toString())
                } else {
                    val dir = File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                        "LocalLab",
                    ).apply { mkdirs() }
                    val dst = File(dir, name)
                    src.copyTo(dst, overwrite = true)
                    promise.resolve(dst.absolutePath)
                }
            } catch (e: Exception) {
                promise.reject("GALLERY_SAVE_ERROR", e.message, e)
            }
        }
    }
}
