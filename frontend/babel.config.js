// Values from frontend/.env are inlined into the bundle as process.env.<NAME> at build time.
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'transform-inline-environment-variables',
      { include: ['BACKEND_URL', 'GOOGLE_MAPS_API_KEY', 'MAPBOX_TOKEN', 'SPOTIFY_CLIENT_ID'] },
    ],
  ],
};
