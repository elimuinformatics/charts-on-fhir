import { TestBed } from '@angular/core/testing';
import { FhirCodeService, getCodeText } from './fhir-code.service';

describe('CodeNameService', () => {
  let service: FhirCodeService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FhirCodeService],
    });
    service = TestBed.inject(FhirCodeService);
  });

  describe('getName', () => {
    it('should return text property', () => {
      expect(service.getName({ text: 'hello' })).toBe('hello');
    });

    it('should prefer text over a coding display', () => {
      expect(service.getName({ text: 'hello', coding: [{ display: 'display' }] })).toBe('hello');
    });

    it('should fall back to the first coding display when text is missing or empty', () => {
      const coding = [{ code: 'no-display' }, { code: '8480-6', display: 'Systolic blood pressure' }];
      expect(service.getName({ coding })).toBe('Systolic blood pressure');
      expect(service.getName({ text: '', coding })).toBe('Systolic blood pressure');
    });

    it('should return an empty string when there is neither text nor a coding display', () => {
      expect(service.getName({ coding: [{ code: '8480-6' }] })).toBe('');
      expect(service.getName({})).toBe('');
    });
  });

  describe('getCodeText', () => {
    it('should return undefined for a missing code', () => {
      expect(getCodeText(undefined)).toBeUndefined();
    });
  });
});
