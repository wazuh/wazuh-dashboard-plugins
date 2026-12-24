import { toEditorAnnotations } from './editor-issues';

describe('toEditorAnnotations', () => {
  it('marks the position of the issue, counting from zero', () => {
    expect(
      toEditorAnnotations({ message: 'Unclosed', line: 3, column: 5 }),
    ).toEqual([{ row: 2, column: 4, type: 'error', text: 'Unclosed' }]);
  });

  it('marks the start of the line when the column is unknown', () => {
    expect(toEditorAnnotations({ message: 'Unclosed', line: 1 })).toEqual([
      { row: 0, column: 0, type: 'error', text: 'Unclosed' },
    ]);
  });

  it('marks nothing without an issue or its position', () => {
    expect(toEditorAnnotations(false)).toEqual([]);
    expect(toEditorAnnotations({ message: 'Unclosed' })).toEqual([]);
  });
});
