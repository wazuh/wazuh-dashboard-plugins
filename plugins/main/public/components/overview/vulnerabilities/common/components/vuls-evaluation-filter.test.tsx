import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import '@testing-library/jest-dom';
import VulsEvaluationFilter from './vuls-evaluation-filter';

describe('VulsEvaluationFilter', () => {
  it('renders the button group with an accessible legend', () => {
    const { getByRole } = render(
      <VulsEvaluationFilter setValue={() => {}} value={null} />,
    );

    expect(
      getByRole('group', { name: 'Evaluated / Under evaluation' }),
    ).toBeInTheDocument();
  });

  it('explains which CVEs are under evaluation', async () => {
    const { getByLabelText, findByRole } = render(
      <VulsEvaluationFilter setValue={() => {}} value={null} />,
    );

    fireEvent.mouseOver(getByLabelText('About Under evaluation'));

    expect(await findByRole('tooltip', { hidden: true })).toHaveTextContent(
      'Under evaluation lists the CVEs that have no score or severity yet. Their severity shows as "-" in the table and as Under evaluation in the charts.',
    );
  });
});
