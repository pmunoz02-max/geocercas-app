import { describe, expect, it, vi } from 'vitest';
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({})) }));
import { buildWritableFields, normalizeActiveStatus } from '../../api/asignaciones.js';

describe('2B.5C assignment deactivation regression', () => {
  it.each([
    [{ status: 'inactive', estado: 'activa' }, false],
    [{ status: 'inactiva', estado: 'active' }, false],
    [{ status: 'active', estado: 'inactiva' }, true],
    [{ estado: 'activa' }, true],
    [{ estado: 'inactiva' }, false],
    [{}, false],
    [{ status: 'unknown', estado: 'activa' }, false],
  ])('sync interprets %j as active=%s', (row, active) => {
    const original = structuredClone(row);
    expect(normalizeActiveStatus(row)).toBe(active);
    expect(row).toEqual(original);
  });
  it.each([
    [{ status: 'inactive' }, { status: 'inactive', estado: 'inactiva' }],
    [{ status: 'active' }, { status: 'active', estado: 'activa' }],
    [{ estado: 'inactiva' }, { status: 'inactive', estado: 'inactiva' }],
    [{ estado: 'activa' }, { status: 'active', estado: 'activa' }],
    [{ status: 'inactive', estado: 'activa' }, { status: 'inactive', estado: 'inactiva' }],
  ])('aligns only submitted state %j', (input, expected) => {
    const original = structuredClone(input);
    const fields = buildWritableFields(input);
    expect(fields).toEqual(expected);
    expect(normalizeActiveStatus(fields)).toBe(expected.status === 'active');
    expect(input).toEqual(original);
  });
  it('preserves omitted states and unrelated identity, geometry references and dates', () => {
    const input = { org_id: 'org', personal_id: 'person', geofence_id: 'fence', start_time: 'original-start', end_time: 'original-end', frequency_minutes: 5 };
    expect(buildWritableFields(input)).toEqual(input);
    expect(buildWritableFields(input)).not.toHaveProperty('status');
    expect(buildWritableFields(input)).not.toHaveProperty('estado');
  });
});
