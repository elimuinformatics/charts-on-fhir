import { Injectable, Inject } from '@angular/core';
import { ScaleOptions } from 'chart.js';
import { CodeableConcept, Observation, ObservationComponent } from 'fhir/r4';
import { merge } from 'lodash-es';
import { DataLayer } from '../../data-layer/data-layer';
import { Mapper } from '../multi-mapper.service';
import { isDefined } from '../../utils';
import { LINEAR_SCALE_OPTIONS } from '../fhir-mapper-options';
import { getMeasurementSettingSuffix, isHomeMeasurement } from './simple-observation-mapper.service';
import { FhirCodeService, getCodeText } from '../fhir-code.service';
import { ReferenceRangeService } from './reference-range.service';

/** Required properties for mapping an Observation with `ComponentObservationMapper` */
export type ComponentObservation = {
  effectiveDateTime?: string;
  effectiveInstant?: string;
  effectivePeriod?: {
    start: string;
  };
  component: ({
    valueQuantity: {
      value: number;
      unit: string;
      code: string;
    };
  } & ObservationComponent)[];
} & Observation;
export function isComponentObservation(resource: Observation): resource is ComponentObservation {
  return !!(
    resource.resourceType === 'Observation' &&
    getCodeText(resource.code) &&
    (resource.effectiveDateTime ?? resource.effectiveInstant ?? resource.effectivePeriod?.start) &&
    resource.component?.length &&
    resource.component.every(
      (c) =>
        getCodeText(c.code) &&
        c.valueQuantity?.value != null &&
        c.valueQuantity?.unit &&
        c.valueQuantity?.code &&
        // all components must have the same units of measure
        c.valueQuantity.unit === resource?.component?.[0].valueQuantity?.unit,
    )
  );
}
/** Maps a FHIR Observation resource that has multiple components */
@Injectable()
export class ComponentObservationMapper implements Mapper<ComponentObservation> {
  constructor(
    @Inject(LINEAR_SCALE_OPTIONS) private readonly linearScaleOptions: ScaleOptions<'linear'>,
    private readonly codeService: FhirCodeService,
    private readonly referenceRangeService: ReferenceRangeService,
  ) {}
  canMap = isComponentObservation;
  /**
   * The app's name for a code, or its `text` or coding `display` when the app returns none. Mappers
   * that accept resources with the exported predicates and call `map` directly, such as
   * `BloodPressureMapper`, rely on this to avoid blank labels.
   */
  private getName(code: CodeableConcept, resource: Observation): string {
    return this.codeService.getName(code, resource) || getCodeText(code) || '';
  }
  map(resource: ComponentObservation, overrideLayerName?: string): DataLayer {
    const codeName = this.getName(resource.code, resource);
    const layerName = overrideLayerName ?? codeName;
    return {
      name: layerName,
      category: resource.category?.flatMap((c) => c.coding?.map((coding) => coding.code)).filter(isDefined),
      datasets: resource.component.map((component) => ({
        label: this.getName(component.code, resource) + getMeasurementSettingSuffix(resource),
        yAxisID: layerName,
        data: [
          {
            x: new Date(resource.effectiveDateTime ?? resource.effectiveInstant ?? resource.effectivePeriod?.start ?? '').getTime(),
            y: component.valueQuantity.value,
            resource,
          },
        ],
        chartsOnFhir: {
          group: this.getName(component.code, resource),
          colorPalette: isHomeMeasurement(resource) ? 'light' : 'dark',
          tags: [isHomeMeasurement(resource) ? 'Home' : 'Clinic'],
          referenceRangeAnnotation: this.referenceRangeService.getAnnotationLabel(component.referenceRange?.[0], this.getName(component.code, resource)),
        },
      })),
      scale: merge({}, this.linearScaleOptions, {
        id: layerName,
        title: { text: [layerName, resource.component[0].valueQuantity.code] },
        stackWeight: resource.component.length,
      }),
      annotations: resource.component
        .flatMap((component) =>
          component.referenceRange?.map((range) =>
            this.referenceRangeService.createReferenceRangeAnnotation(range, this.getName(component.code, resource), layerName),
          ),
        )
        .filter(isDefined),
    };
  }
}
