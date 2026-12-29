import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { ButtonDownloadSbom } from './download-sbom';
import * as FileSaver from '../../../../services/file-saver';
import { ErrorHandler } from '../../../../react-services/error-management';

const mockGet = jest.fn();
jest.mock('../../../../kibana-services', () => ({
  getHttp: () => ({ get: mockGet }),
}));
jest.mock('../../../../react-services/app-state', () => ({
  AppState: { getClusterInfo: () => ({ cluster: 'cluster-a' }) },
}));
jest.mock('../../../../services/file-saver', () => ({ saveAs: jest.fn() }));
jest.mock('../../../../react-services/error-management', () => ({
  ErrorHandler: { handleError: jest.fn() },
  ErrorFactory: { create: (_: unknown, options: unknown) => options },
  HttpError: class {},
}));

const renderButton = (currentAgentData: object) =>
  render(
    <Provider
      store={configureMockStore()({ appStateReducers: { currentAgentData } })}
    >
      <ButtonDownloadSbom />
    </Provider>,
  );

const getButton = () => screen.getByRole('button', { name: 'Download SBOM' });

const readBlob = (blob: Blob) =>
  new Promise<string>(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(blob);
  });

describe('ButtonDownloadSbom', () => {
  beforeEach(() => jest.clearAllMocks());

  it('asks for an agent when none is selected', async () => {
    renderButton({});

    expect(getButton()).toBeDisabled();
    fireEvent.mouseOver(getButton().parentElement as HTMLElement);
    expect(
      await screen.findByText(
        'Select an agent with Explore agent to download its SBOM',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ['CycloneDX JSON', 'json', { bomFormat: 'CycloneDX' }],
    ['CycloneDX XML', 'xml', '<bom/>'],
  ])('downloads the SBOM of the agent as %s', async (label, format, sbom) => {
    // The HTTP client parses JSON and leaves XML as text
    mockGet.mockResolvedValue(sbom);
    renderButton({ id: '001', name: 'web' });

    fireEvent.click(getButton());
    fireEvent.click(await screen.findByText(label));

    await waitFor(() =>
      expect(FileSaver.saveAs).toHaveBeenCalledWith(
        expect.any(Blob),
        `web-001.cdx.${format}`,
      ),
    );
    const [blob] = (FileSaver.saveAs as jest.Mock).mock.calls[0];
    const content = await readBlob(blob);
    expect(format === 'json' ? JSON.parse(content) : content).toEqual(sbom);
    expect(mockGet).toHaveBeenCalledWith('/api/sbom/agents/001', {
      query: { format, cluster: 'cluster-a' },
    });
  });

  it('reports a failed download', async () => {
    const error = new Error('No packages found');
    mockGet.mockRejectedValue(error);
    renderButton({ id: '001', name: 'web' });

    fireEvent.click(getButton());
    fireEvent.click(await screen.findByText('CycloneDX JSON'));

    await waitFor(() =>
      expect(ErrorHandler.handleError).toHaveBeenCalledWith(
        expect.objectContaining({ error }),
      ),
    );
    expect(FileSaver.saveAs).not.toHaveBeenCalled();
  });
});
