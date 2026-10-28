# R8 rules for the release build. The Mapbox, Play services, Coil and OkHttp libraries ship their own
# consumer rules; these cover what they leave out.
-dontwarn okhttp3.internal.platform.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
-dontwarn javax.annotation.**
-keep class live.geobeats.wear.** { *; }
