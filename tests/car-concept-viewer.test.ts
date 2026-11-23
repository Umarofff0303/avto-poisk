import { describe, expect, it } from 'vitest';
import { HomeHero3D } from '@/components/home/HomeHero3D';
import { CarConceptViewer } from '@/components/3d/CarConceptViewer';

describe('3D Car Concept components', () => {
  it('exports HomeHero3D as a valid React component', () => {
    expect(typeof HomeHero3D).toBe('function');
  });

  it('exports CarConceptViewer as a valid React component', () => {
    expect(typeof CarConceptViewer).toBe('function');
  });
});
