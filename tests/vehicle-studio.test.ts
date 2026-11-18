import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getVehiclePartZone, VEHICLE_HOTSPOTS, VEHICLE_MODEL_URL } from '@/lib/vehicle-studio';
import { PART_ZONES } from '@/lib/part-zones';

describe('Real vehicle model interaction', () => {
  it.each([
    [['rim_fl', 'wheel_fl'], 'wheels'],
    [['tire_3', 'wheel_fr'], 'wheels'],
    [['brake_2', 'wheel_fl'], 'brakes'],
    [['brakes', 'main'], 'electrics'],
    [['lights_red', 'main'], 'electrics'],
    [['leds', 'main'], 'electrics'],
    [['steering_wheel'], 'chassis'],
    [['body', 'main'], 'body'],
    [['glass', 'main'], 'body'],
    [['unknown', 'wheel_rr'], 'wheels'],
    [['unknown', 'RootNode'], null],
  ] as const)('maps authored nodes %j to %s', (names, expected) => {
    expect(getVehiclePartZone(names)).toBe(expected);
  });

  it('uses real catalog categories for every hotspot', () => {
    const zones = PART_ZONES.map(zone => zone.id);
    for (const hotspot of VEHICLE_HOTSPOTS) expect(zones).toContain(hotspot.zone);
  });

  it('distinguishes headlamp covers from windows in the combined glass mesh', () => {
    expect(getVehiclePartZone(['glass'], { x: 0.7, y: 0.6, z: -1.8 })).toBe('electrics');
    expect(getVehiclePartZone(['glass'], { x: -0.7, y: 0.6, z: -1.8 })).toBe('electrics');
    expect(getVehiclePartZone(['glass'], { x: 0, y: 1.1, z: -0.4 })).toBe('body');
  });

  it('ships a self-contained GLB without runtime Draco decoding', () => {
    const buffer = readFileSync(`public${VEHICLE_MODEL_URL}`);
    expect(buffer.toString('ascii', 0, 4)).toBe('glTF');
    expect(buffer.readUInt32LE(4)).toBe(2);
    expect(buffer.readUInt32LE(8)).toBe(buffer.length);
    const json = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)));
    expect(json.extensionsRequired || []).not.toContain('KHR_draco_mesh_compression');
    expect(json.buffers.every((item: { uri?: string }) => !item.uri)).toBe(true);
    expect(json.meshes.length).toBeGreaterThan(20);
    expect(json.nodes.some((node: { name?: string }) => node.name === 'body')).toBe(true);
    expect(buffer.length).toBeLessThan(10_000_000);
  });
});
