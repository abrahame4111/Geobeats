#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(GeoBeatsSpotify, NSObject)

RCT_EXTERN_METHOD(play:(NSString *)clientID
                  uri:(NSString *)uri
                  positionMs:(NSNumber *)positionMs
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(pause:(NSString *)clientID
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(authorize:(NSString *)clientID
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(disconnect)

@end

@interface RCT_EXTERN_MODULE(GeoBeatsBootAssets, NSObject)
@end
