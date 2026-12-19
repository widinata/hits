import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedGoogleMapsHost,
  validateGoogleMapsUrl,
  parseGoogleMapsUrlMetadata,
  isValidPlacesPhotoName,
  buildProxyPhotoUrl,
  sanitizeStoredPhotoUrl,
  formatPlaceReviewsSummary,
} from './googleMapsUrl';

test('isAllowedGoogleMapsHost allows official Google Maps domains', () => {
  assert.equal(isAllowedGoogleMapsHost('maps.app.goo.gl'), true);
  assert.equal(isAllowedGoogleMapsHost('goo.gl'), true);
  assert.equal(isAllowedGoogleMapsHost('maps.google.com'), true);
  assert.equal(isAllowedGoogleMapsHost('www.google.com'), true);
  assert.equal(isAllowedGoogleMapsHost('www.google.co.id'), true);
  assert.equal(isAllowedGoogleMapsHost('google.com'), true);
});

test('isAllowedGoogleMapsHost blocks non-Google and private/local hosts (SSRF protection)', () => {
  assert.equal(isAllowedGoogleMapsHost('localhost'), false);
  assert.equal(isAllowedGoogleMapsHost('127.0.0.1'), false);
  assert.equal(isAllowedGoogleMapsHost('169.254.169.254'), false);
  assert.equal(isAllowedGoogleMapsHost('10.0.0.5'), false);
  assert.equal(isAllowedGoogleMapsHost('192.168.1.10'), false);
  assert.equal(isAllowedGoogleMapsHost('172.16.0.1'), false);
  assert.equal(isAllowedGoogleMapsHost('[::1]'), false);
  assert.equal(isAllowedGoogleMapsHost('evil.com'), false);
  assert.equal(isAllowedGoogleMapsHost('google.com.evil.com'), false);
  assert.equal(isAllowedGoogleMapsHost('maps.evil.goo.gl'), false);
});

test('validateGoogleMapsUrl validates schemes, paths, and blocks malicious URLs', () => {
  assert.equal(validateGoogleMapsUrl('https://maps.app.goo.gl/abc123XYZ').ok, true);
  assert.equal(validateGoogleMapsUrl('https://goo.gl/maps/abc123XYZ').ok, true);
  assert.equal(
    validateGoogleMapsUrl('https://www.google.com/maps/place/Hotel+Lovina/@-8.16,115.02,17z').ok,
    true
  );
  assert.equal(validateGoogleMapsUrl('javascript:alert(1)').ok, false);
  assert.equal(validateGoogleMapsUrl('http://127.0.0.1:3000/api/state').ok, false);
  assert.equal(validateGoogleMapsUrl('https://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(validateGoogleMapsUrl('https://user:pass@maps.google.com/maps').ok, false);
  assert.equal(validateGoogleMapsUrl('https://goo.gl/notmaps/123').ok, false);
  assert.equal(validateGoogleMapsUrl('https://www.google.com/search?q=hotel').ok, false);
});

test('parseGoogleMapsUrlMetadata prioritizes !3d!4d pin over @ viewport center', () => {
  const url =
    'https://www.google.com/maps/place/The+Lovina+Bali/@-8.160000,115.010000,15z/data=!4m9!3m8!1s0x2dd19a:0x123!8m2!3d-8.165432!4d115.023456!16s%2Fg%2F123';
  const parsed = parseGoogleMapsUrlMetadata(url);
  assert.equal(parsed.latitude, -8.165432);
  assert.equal(parsed.longitude, 115.023456);
  assert.equal(parsed.placeName, 'The Lovina Bali');
});

test('parseGoogleMapsUrlMetadata falls back to @lat,lng and extracts query_place_id', () => {
  const url =
    'https://www.google.com/maps/place/Hotel+Pantai+Singaraja/@-8.112345,115.087654,17z?query_place_id=ChIJN1t_tDeuEmsRUsoyG83frY4';
  const parsed = parseGoogleMapsUrlMetadata(url);
  assert.equal(parsed.latitude, -8.112345);
  assert.equal(parsed.longitude, 115.087654);
  assert.equal(parsed.placeName, 'Hotel Pantai Singaraja');
  assert.equal(parsed.placeId, 'ChIJN1t_tDeuEmsRUsoyG83frY4');
});

test('parseGoogleMapsUrlMetadata reads ?q=lat,lng and ?ll=lat,lng coordinates', () => {
  const qParsed = parseGoogleMapsUrlMetadata('https://maps.google.com/?q=-8.1512,115.0987');
  assert.equal(qParsed.latitude, -8.1512);
  assert.equal(qParsed.longitude, 115.0987);

  const llParsed = parseGoogleMapsUrlMetadata('https://maps.google.com/?ll=-8.1201,115.0702');
  assert.equal(llParsed.latitude, -8.1201);
  assert.equal(llParsed.longitude, 115.0702);
});

test('isValidPlacesPhotoName allows only valid Places API v1 photo resources', () => {
  assert.equal(
    isValidPlacesPhotoName('places/ChIJN1t_tDeuEmsRUsoyG83frY4/photos/AXCi2Q7_abc-123'),
    true
  );
  assert.equal(isValidPlacesPhotoName('places/../photos/abc'), false);
  assert.equal(isValidPlacesPhotoName('https://evil.com/photo.jpg'), false);
  assert.equal(isValidPlacesPhotoName('places/abc/photos/xyz?key=secret'), false);
});

test('buildProxyPhotoUrl and sanitizeStoredPhotoUrl keep API key out of client URLs', () => {
  const proxy = buildProxyPhotoUrl('places/ChIJ123/photos/Photo_456', 9999);
  assert.equal(
    proxy,
    '/api/locations/google-photo?name=places%2FChIJ123%2Fphotos%2FPhoto_456&maxWidthPx=1600'
  );
  assert.equal(sanitizeStoredPhotoUrl(proxy), proxy);
  assert.equal(sanitizeStoredPhotoUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeStoredPhotoUrl('https://lh3.googleusercontent.com/abc'), 'https://lh3.googleusercontent.com/abc');
});

test('formatPlaceReviewsSummary prefers direct summary and builds truthful fallback', () => {
  assert.equal(
    formatPlaceReviewsSummary({
      editorialOrAiSummary: 'Hotel tepi pantai dengan pelayanan ramah.',
      rating: 4.6,
      reviewCount: 120,
    }),
    'Hotel tepi pantai dengan pelayanan ramah.'
  );
  const fallback = formatPlaceReviewsSummary({
    editorialOrAiSummary: null,
    rating: 4.5,
    reviewCount: 250,
    reviewsCountReturned: 5,
  });
  assert.ok(fallback?.includes('4.5/5'));
  assert.ok(fallback?.includes('250'));
  assert.equal(formatPlaceReviewsSummary({}), null);
});
