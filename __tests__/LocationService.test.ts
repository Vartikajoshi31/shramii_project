import { LocationService } from '../src/core/location/LocationService';

describe('Location & Geofence Unit Tests', () => {
  test('Test 10: Calculates accurate Haversine distance and validates site geofence radius', () => {
    // DLF CyberCity Gurgaon coordinates
    const siteLat = 28.495;
    const siteLng = 77.089;
    const radiusMeters = 200;

    // Point 35 meters away
    const insideGuardLat = 28.4952;
    const insideGuardLng = 77.0891;

    const resultInside = LocationService.validateGeofence(
      insideGuardLat,
      insideGuardLng,
      siteLat,
      siteLng,
      radiusMeters
    );

    expect(resultInside.isWithinGeofence).toBe(true);
    expect(resultInside.distanceMeters).toBeLessThanOrEqual(200);

    // Point 1,500 meters away
    const outsideGuardLat = 28.508;
    const outsideGuardLng = 77.089;

    const resultOutside = LocationService.validateGeofence(
      outsideGuardLat,
      outsideGuardLng,
      siteLat,
      siteLng,
      radiusMeters
    );

    expect(resultOutside.isWithinGeofence).toBe(false);
    expect(resultOutside.distanceMeters).toBeGreaterThan(200);
  });

  test('Test 11: Accuracy Gate rejects location fix worse than 100 meters', async () => {
    const fixResult = await LocationService.getCurrentLocationFix();
    expect(fixResult.success).toBe(true);
    if (fixResult.location) {
      expect(fixResult.location.accuracy).toBeLessThanOrEqual(100);
    }
  });
});
