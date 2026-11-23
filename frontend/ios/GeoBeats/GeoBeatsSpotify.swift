import Foundation
import React
import SpotifyiOS

/** Native counterpart to Android's GeoBeatsSpotify module. */
@objc(GeoBeatsSpotify)
final class GeoBeatsSpotify: NSObject, SPTAppRemoteDelegate {
  private static weak var activeModule: GeoBeatsSpotify?
  private var remote: SPTAppRemote?
  private var clientID = ""
  private let redirectURL = URL(string: "geobeats://spotify-remote")!
  private var pendingPlayback: ((SPTAppRemotePlayerAPI) -> Void)?
  private var pendingAuthorization: RCTPromiseResolveBlock?
  private var pendingAuthorizationReject: RCTPromiseRejectBlock?

  override init() {
    super.init()
    Self.activeModule = self
  }

  @objc static func requiresMainQueueSetup() -> Bool { true }

  private func makeRemote(_ id: String) -> SPTAppRemote {
    if let remote, clientID == id { return remote }

    clientID = id
    let configuration = SPTConfiguration(clientID: id, redirectURL: redirectURL)
    let appRemote = SPTAppRemote(configuration: configuration, logLevel: .none)
    appRemote.delegate = self
    remote = appRemote
    return appRemote
  }

  @objc(play:uri:positionMs:resolver:rejecter:)
  func play(_ id: String, uri: String, positionMs: NSNumber, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
    let appRemote = makeRemote(id)
    let command: (SPTAppRemotePlayerAPI) -> Void = { playerAPI in
      playerAPI.play(uri) { _, playError in
        if let playError {
          reject("spotify_play", playError.localizedDescription, playError)
          return
        }
        let position = positionMs.intValue
        guard position > 2_000 else { resolve(true); return }
        playerAPI.seek(toPosition: position) { _, seekError in
          if let seekError {
            reject("spotify_seek", seekError.localizedDescription, seekError)
          } else {
            resolve(true)
          }
        }
      }
    }

    if appRemote.isConnected, let playerAPI = appRemote.playerAPI {
      command(playerAPI)
      return
    }

    pendingPlayback = command
    beginAuthorization(remote: appRemote, playURI: uri, reject: reject)
  }

  @objc(pause:resolver:rejecter:)
  func pause(_ id: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
    let appRemote = makeRemote(id)
    let command: (SPTAppRemotePlayerAPI) -> Void = { playerAPI in
      playerAPI.pause { _, pauseError in
        if let pauseError { reject("spotify_pause", pauseError.localizedDescription, pauseError) } else { resolve(true) }
      }
    }
    if appRemote.isConnected, let playerAPI = appRemote.playerAPI {
      command(playerAPI)
    } else {
      pendingPlayback = command
      beginAuthorization(remote: appRemote, playURI: "", reject: reject)
    }
  }

  @objc(authorize:resolver:rejecter:)
  func authorize(_ id: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
    let appRemote = makeRemote(id)
    if appRemote.isConnected {
      resolve(true)
      return
    }
    pendingAuthorization = resolve
    pendingAuthorizationReject = reject
    beginAuthorization(remote: appRemote, playURI: "", reject: reject)
  }

  @objc(disconnect)
  func disconnect() { if let remote { remote.disconnect() }; remote = nil }

  private func beginAuthorization(remote: SPTAppRemote, playURI: String, reject: @escaping RCTPromiseRejectBlock) {
    remote.authorizeAndPlayURI(playURI) { [weak self] started in
      guard started else {
        reject("spotify_not_installed", "Spotify must be installed to control playback.", nil)
        return
      }
      self?.waitForConnection(remote)
    }
  }

  private func waitForConnection(_ appRemote: SPTAppRemote) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self, weak appRemote] in
      guard let self, let appRemote, !appRemote.isConnected else { return }
      self.rejectPending(code: "spotify_connect", message: "Spotify did not return a connection in time.")
    }
  }

  static func handleOpenURL(_ url: URL) -> Bool {
    guard let module = activeModule, let remote = module.remote,
          let parameters = remote.authorizationParameters(from: url) else { return false }

    if let errorDescription = parameters[SPTAppRemoteErrorDescriptionKey] {
      module.rejectPending(code: "spotify_authorization", message: errorDescription)
      return true
    }
    guard let token = parameters[SPTAppRemoteAccessTokenKey] else { return false }
    remote.connectionParameters.accessToken = token
    remote.connect()
    return true
  }

  func appRemoteDidEstablishConnection(_ appRemote: SPTAppRemote) {
    if let resolve = pendingAuthorization {
      resolve(true)
      pendingAuthorization = nil
      pendingAuthorizationReject = nil
    }
    if let playerAPI = appRemote.playerAPI, let playback = pendingPlayback {
      pendingPlayback = nil
      playback(playerAPI)
    }
  }

  func appRemote(_ appRemote: SPTAppRemote, didDisconnectWithError error: Error?) {
    if let error { rejectPending(code: "spotify_disconnect", message: error.localizedDescription) }
  }

  func appRemote(_ appRemote: SPTAppRemote, didFailConnectionAttemptWithError error: Error?) {
    rejectPending(code: "spotify_connect", message: error?.localizedDescription ?? "Spotify connection failed.")
  }

  private func rejectPending(code: String, message: String) {
    pendingAuthorizationReject?(code, message, nil)
    pendingAuthorization = nil
    pendingAuthorizationReject = nil
    pendingPlayback = nil
  }
}
