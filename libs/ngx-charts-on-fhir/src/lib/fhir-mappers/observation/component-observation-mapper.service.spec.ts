import { Observation } from 'fhir/r4';
import { ComponentObservation, ComponentObservationMapper } from './component-observation-mapper.service';
import { TestBed } from '@angular/core/testing';
import { FhirCodeService } from '../fhir-code.service';
import { LINEAR_SCALE_OPTIONS, ANNOTATION_OPTIONS } from '../fhir-mapper-options';
import { ReferenceRangeService } from './reference-range.service';

describe('ComponentObservationMapper', () => {
  let mapper: ComponentObservationMapper;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LINEAR_SCALE_OPTIONS, useValue: { type: 'linear' } },
        { provide: ANNOTATION_OPTIONS, useValue: { type: 'box' } },
        ComponentObservationMapper,
        ReferenceRangeService,
        FhirCodeService,
      ],
    });
    mapper = TestBed.inject(ComponentObservationMapper);
  });

  describe('canMap', () => {
    it('should return true for a ComponentObservation', () => {
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.canMap(observation)).toBe(true);
    });

    it('should return true for a ComponentObservation with 0 value', () => {
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 0, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.canMap(observation)).toBe(true);
    });

    it('should return true when codes have a coding display but no text', () => {
      const observation: Observation = {
        resourceType: 'Observation',
        status: 'final',
        code: { coding: [{ system: 'http://loinc.org', code: '85354-9', display: 'Blood pressure panel' }] },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { coding: [{ system: 'http://loinc.org', code: '8480-6', display: 'Systolic blood pressure' }] },
            valueQuantity: { value: 120, unit: 'mm[Hg]', code: 'mm[Hg]' },
          },
        ],
      };
      expect(mapper.canMap(observation)).toBe(true);
    });

    it('should return false when a component code has neither text nor a coding display', () => {
      const observation: Observation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { coding: [{ system: 'http://loinc.org', code: '8480-6' }] },
            valueQuantity: { value: 120, unit: 'mm[Hg]', code: 'mm[Hg]' },
          },
        ],
      };
      expect(mapper.canMap(observation)).toBe(false);
    });

    it('should label display-only components by their display when the app code service names only text', () => {
      const textOnlyCodeService: FhirCodeService = { getName: (code) => code.text ?? '' };
      const textOnlyMapper = new ComponentObservationMapper({ type: 'linear' }, textOnlyCodeService, TestBed.inject(ReferenceRangeService));
      const observation: Observation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'Blood Pressure' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { coding: [{ system: 'http://loinc.org', code: '8480-6', display: 'Systolic blood pressure' }] },
            valueQuantity: { value: 120, unit: 'mm[Hg]', code: 'mm[Hg]' },
          },
        ],
      };
      expect(textOnlyMapper.canMap(observation)).toBe(true);
      const layer = textOnlyMapper.map(observation as ComponentObservation);
      expect(layer.name).toBe('Blood Pressure');
      expect(layer.datasets[0].label).toBe('Systolic blood pressure');
      expect(layer.datasets[0].chartsOnFhir?.group).toBe('Systolic blood pressure');
    });

    it('should return false for an Observation with no component', () => {
      const observation: Observation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
      };
      expect(mapper.canMap(observation)).toBe(false);
    });
  });

  describe('map', () => {
    it('should map each component to a dataset', () => {
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { text: 'one' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
          {
            code: { text: 'two' },
            valueQuantity: { value: 8, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.map(observation).datasets).toEqual([jasmine.objectContaining({ label: 'one' }), jasmine.objectContaining({ label: 'two' })]);
    });

    it('should map effectiveDateTime to x value in milliseconds', () => {
      const date = new Date();
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: date.toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.map(observation).datasets[0].data[0].x).toEqual(date.getTime());
    });

    it('should map effectiveInstant to x value in milliseconds', () => {
      const date = new Date();
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveInstant: date.toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.map(observation).datasets[0].data[0].x).toEqual(date.getTime());
    });

    it('should map effectivePeriod.start to x value in milliseconds', () => {
      const date = new Date();
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectivePeriod: { start: date.toISOString() },
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.map(observation).datasets[0].data[0].x).toEqual(date.getTime());
    });

    it('should map valueQuantity.value to y value', () => {
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.map(observation).datasets[0].data[0].y).toEqual(7);
    });

    it('should map valueQuantity.code to the title of a linear scale', () => {
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.map(observation).scale).toEqual(
        jasmine.objectContaining({
          id: 'text',
          type: 'linear',
          title: { text: ['text', 'code'] },
        }),
      );
    });

    it('should map referenceRange to an annotation', () => {
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
            referenceRange: [
              {
                low: { value: 1 },
                high: { value: 10 },
              },
            ],
          },
        ],
      };
      expect(mapper.map(observation).annotations?.[0]).toEqual(
        jasmine.objectContaining({
          type: 'box',
          yScaleID: 'text',
          yMin: 1,
          yMax: 10,
        }),
      );
    });

    it('should map category', () => {
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        category: [{ coding: [{ code: 'A' }] }, { coding: [{ code: 'B' }] }],
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect(mapper.map(observation).category).toEqual(['A', 'B']);
    });

    it('should use custom layer name as axis label', () => {
      const observation: ComponentObservation = {
        resourceType: 'Observation',
        status: 'final',
        code: { text: 'text' },
        effectiveDateTime: new Date().toISOString(),
        component: [
          {
            code: { text: 'component' },
            valueQuantity: { value: 7, unit: 'unit', code: 'code' },
          },
        ],
      };
      expect((mapper.map(observation, 'custom').scale as any).title.text[0]).toBe('custom');
    });
  });
});
