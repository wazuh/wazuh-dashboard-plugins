import {
  hasStageInPackageName,
  isWazuhPreRelease,
  setWazuhBuildInfo,
} from './kibana-services';

const setStage = (stage: string) =>
  setWazuhBuildInfo({ version: '5.0.0', revision: '01', stage });

describe('isWazuhPreRelease()', () => {
  afterEach(() => {
    setWazuhBuildInfo({ version: '', revision: '01', stage: '' });
  });

  describe('pre-release stages → true', () => {
    it.each([
      ['alpha'],
      ['alpha1'],
      ['ALPHA'],
      ['Alpha2'],
      ['beta'],
      ['beta2'],
      ['BETA'],
      ['Beta3'],
    ])('stage "%s" should return true', stage => {
      setStage(stage);
      expect(isWazuhPreRelease()).toBe(true);
    });
  });

  describe('production / unknown stages → false', () => {
    it.each([['rc'], ['rc1'], ['RC'], [''], ['stable'], ['unknown']])(
      'stage "%s" should return false',
      stage => {
        setStage(stage);
        expect(isWazuhPreRelease()).toBe(false);
      },
    );
  });
});

describe('hasStageInPackageName()', () => {
  afterEach(() => {
    setWazuhBuildInfo({ version: '', revision: '01', stage: '' });
  });

  it.each([['alpha1'], ['beta2'], ['rc'], ['rc3'], ['RC1']])(
    'stage "%s" should return true',
    stage => {
      setStage(stage);
      expect(hasStageInPackageName()).toBe(true);
    },
  );

  it.each([[''], ['stable'], ['unknown']])(
    'stage "%s" should return false',
    stage => {
      setStage(stage);
      expect(hasStageInPackageName()).toBe(false);
    },
  );
});
