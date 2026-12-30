import { exportSearchToCSV, parseData } from './data-grid-service';
import { search, SearchParams } from '../search-bar/search-bar-service';
import * as FileSaver from '../../../services/file-saver';
import { SearchResponse } from '../../../../../../src/core/server';

jest.mock('../search-bar/search-bar-service', () => ({
  search: jest.fn(),
}));
jest.mock('../../../services/file-saver', () => ({
  saveAs: jest.fn(),
}));

describe('describe-grid-test', () => {
  describe('exportSearchToCSV', () => {
    it('saves the selected fields of the hits as CSV', async () => {
      (search as jest.Mock).mockResolvedValue({
        hits: { hits: [{ _source: { id: 1, name: 'a, b' } }] },
      });

      await exportSearchToCSV({
        indexPattern: {
          fields: { getByType: () => [] },
          flattenHit: (hit: { _source: object }) => ({ ...hit._source }),
        },
        fields: ['name', 'id'],
      } as unknown as SearchParams);

      const [blob, filename] = (FileSaver.saveAs as jest.Mock).mock.calls[0];
      const csv = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsText(blob);
      });
      expect(csv).toBe('name,id\n"a, b",1');
      expect(blob.type).toBe('text/csv');
      expect(filename).toMatch(/^events-.*\.csv$/);
    });
  });

  describe('exportSearchToCSV formula values', () => {
    it('neutralizes formula strings, also nested, but not numbers', async () => {
      (FileSaver.saveAs as jest.Mock).mockClear();
      (search as jest.Mock).mockResolvedValue({
        hits: {
          hits: [
            {
              _source: {
                'agent.name': '=1+1',
                groups: ['default', '@x'],
                delta: -5,
              },
            },
          ],
        },
      });

      await exportSearchToCSV({
        indexPattern: {
          fields: { getByType: () => [] },
          flattenHit: (hit: { _source: object }) => ({ ...hit._source }),
        },
        fields: ['agent.name', 'groups', 'delta'],
      } as unknown as SearchParams);

      const [blob] = (FileSaver.saveAs as jest.Mock).mock.calls[0];
      const csv = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsText(blob);
      });
      expect(csv).toBe(
        `agent.name,groups,delta\n'=1+1,"[""default"",""'@x""]",-5`,
      );
    });
  });

  describe('parseData', () => {
    it('should parse data extract source fields correctly', () => {
      const resultsHits: SearchResponse['hits']['hits'] = [
        {
          _id: 'id-1',
          _index: 'index-1',
          _type: 'type-1',
          _score: 1,
          _source: {
            test: true,
          },
        },
      ];

      const expectedResult = [
        {
          _id: 'id-1',
          _index: 'index-1',
          _type: 'type-1',
          _score: 1,
          test: true,
        },
      ];

      expect(parseData(resultsHits)).toEqual(expectedResult);
    });

    it('should parse data handle invalid hits', () => {
      const resultsHits: SearchResponse['hits']['hits'] = [
        // @ts-expect-error
        undefined,
        // @ts-expect-error
        null,
        // @ts-expect-error
        0,
      ];

      const expectedResult = [{}, {}, {}];

      expect(parseData(resultsHits)).toEqual(expectedResult);
    });
  });
});
