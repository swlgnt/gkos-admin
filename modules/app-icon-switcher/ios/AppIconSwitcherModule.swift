import ExpoModulesCore
import UIKit

public class AppIconSwitcherModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppIconSwitcher")

    Function("isSupported") { () -> Bool in
      return UIApplication.shared.supportsAlternateIcons
    }

    AsyncFunction("getIconNameAsync") { (promise: Promise) in
      DispatchQueue.main.async {
        promise.resolve(UIApplication.shared.alternateIconName)
      }
    }

    AsyncFunction("setIconNameAsync") { (iconName: String?, _allNames: [String], promise: Promise) in
      DispatchQueue.main.async {
        guard UIApplication.shared.supportsAlternateIcons else {
          promise.resolve(false)
          return
        }
        let target: String?
        if let raw = iconName?.trimmingCharacters(in: .whitespacesAndNewlines),
           !raw.isEmpty,
           raw != "default" {
          target = raw
        } else {
          target = nil
        }

        if UIApplication.shared.alternateIconName == target {
          promise.resolve(true)
          return
        }

        UIApplication.shared.setAlternateIconName(target) { error in
          if let error = error {
            promise.reject("ICON_SWITCH_FAILED", error.localizedDescription)
          } else {
            promise.resolve(true)
          }
        }
      }
    }
  }
}
