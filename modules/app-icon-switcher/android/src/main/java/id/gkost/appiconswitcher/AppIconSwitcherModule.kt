package id.gkost.appiconswitcher

import android.content.ComponentName
import android.content.pm.PackageManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AppIconSwitcherModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AppIconSwitcher")

    Function("isSupported") {
      true
    }

    AsyncFunction("getIconNameAsync") {
      val ctx = appContext.reactContext ?: return@AsyncFunction null
      val pm = ctx.packageManager
      val pkg = ctx.packageName
      val defaultComp = ComponentName(pkg, "$pkg.MainActivityDefault")
      val defaultState = pm.getComponentEnabledSetting(defaultComp)
      if (defaultState == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
        return@AsyncFunction null
      }
      null
    }

    AsyncFunction("setIconNameAsync") { iconName: String?, allNames: List<String> ->
      val ctx = appContext.reactContext ?: return@AsyncFunction false
      val pm = ctx.packageManager
      val pkg = ctx.packageName
      val normalized = iconName?.trim()?.takeIf { it.isNotEmpty() && it != "default" }

      val allAliases = mutableListOf("$pkg.MainActivityDefault")
      for (name in allNames) {
        val clean = name.trim()
        if (clean.isNotEmpty() && clean != "default") {
          allAliases.add("$pkg.MainActivity_$clean")
        }
      }

      val targetAlias = if (normalized == null) {
        "$pkg.MainActivityDefault"
      } else {
        "$pkg.MainActivity_$normalized"
      }

      if (!allAliases.contains(targetAlias)) {
        return@AsyncFunction false
      }

      // Enable the target alias BEFORE disabling others so the app never disappears from the launcher.
      pm.setComponentEnabledSetting(
        ComponentName(pkg, targetAlias),
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
        PackageManager.DONT_KILL_APP
      )

      for (alias in allAliases) {
        if (alias != targetAlias) {
          pm.setComponentEnabledSetting(
            ComponentName(pkg, alias),
            PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
          )
        }
      }
      true
    }
  }
}
