package com.mazharansari.locallab

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.common.JavascriptException
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.mazharansari.locallab.crash.JsCrashFrames
import com.mazharansari.locallab.devicememory.DeviceMemoryPackage
import com.mazharansari.locallab.download.DownloadManagerPackage
import com.mazharansari.locallab.hardwarekeyboard.HardwareKeyboardPackage
import com.mazharansari.locallab.imagetools.ImageToolsPackage
import com.mazharansari.locallab.localdream.LocalDreamPackage
import com.mazharansari.locallab.mediashare.MediaSharePackage
import com.mazharansari.locallab.pdf.PDFExtractorPackage
import com.mazharansari.locallab.tts.LocalTtsPackage

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          add(DownloadManagerPackage())
          add(LocalDreamPackage())
          add(PDFExtractorPackage())
          add(DeviceMemoryPackage())
          add(HardwareKeyboardPackage())
          add(MediaSharePackage())
          add(ImageToolsPackage())
          add(LocalTtsPackage())
        },
      exceptionHandler = { error ->
        throw if (error is JavascriptException) JsCrashFrames.withJsFrames(error) else error
      },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}
