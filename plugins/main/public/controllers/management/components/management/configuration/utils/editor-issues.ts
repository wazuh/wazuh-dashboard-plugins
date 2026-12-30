/**
 * How long the configuration editors wait after the last change before
 * checking the content. Parsing a large file on every keystroke blocks typing.
 */
export const EDITOR_VALIDATION_DELAY_MS = 300;

/** A problem in the edited content and where it is, when that is known. */
export interface EditorIssue {
  message: string;
  line?: number;
  column?: number;
}

export interface EditorAnnotation {
  row: number;
  column: number;
  type: string;
  text: string;
}

/**
 * Editor gutter annotations for an issue: one marker at its position (0-based
 * row and column), or none when the position is unknown.
 */
export const toEditorAnnotations = (
  issue: false | EditorIssue,
): EditorAnnotation[] =>
  issue && issue.line
    ? [
        {
          row: issue.line - 1,
          column: issue.column ? issue.column - 1 : 0,
          type: 'error',
          text: issue.message,
        },
      ]
    : [];
