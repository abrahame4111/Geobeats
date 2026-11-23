import Foundation

/**
 Resolves the pages bundled by the iOS target for react-native-webview.
 WKWebView can only load local files from inside the installed app sandbox.
 */
@objc(GeoBeatsBootAssets)
class GeoBeatsBootAssets: NSObject {
  @objc
  func constantsToExport() -> [AnyHashable: Any]! {
    guard let resourceURL = Bundle.main.resourceURL else { return [:] }
    return ["bootPageBaseUrl": resourceURL.appendingPathComponent("boot").absoluteString]
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    false
  }
}
