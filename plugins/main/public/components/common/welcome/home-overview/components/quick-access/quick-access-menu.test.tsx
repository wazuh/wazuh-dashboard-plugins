import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BehaviorSubject } from 'rxjs';
import '../../test-utils/setup-home-overview-test';
import { getCore } from '../../../../../../kibana-services';
import { QuickAccessMenu } from './quick-access-menu';
import {
  getModuleUrl,
  getRulesUrl,
  getDecodersUrl,
  getDetectorsUrl,
  getIntegrationsUrl,
  getKvdbsUrl,
  getFiltersUrl,
  getAiAssistantUrl,
  getCtiFeedUrl,
} from '../../utils/navigation';

jest.mock('../../utils/navigation', () => ({
  getModuleUrl: jest.fn((appId: string) => `/mock/${appId}`),
  getRulesUrl: jest.fn(() => '/mock/rules'),
  getDecodersUrl: jest.fn(() => '/mock/decoders'),
  getDetectorsUrl: jest.fn(() => '/mock/detectors'),
  getIntegrationsUrl: jest.fn(() => '/mock/sa-integrations'),
  getKvdbsUrl: jest.fn(() => '/mock/kvdbs'),
  getFiltersUrl: jest.fn(() => '/mock/sa-integrations#/filters'),
  getAiAssistantUrl: jest.fn(() => '/mock/wazuhAiAssistant'),
  isAiAssistantRegistered: jest.fn((apps: ReadonlyMap<string, unknown>) =>
    apps.has('wazuhAiAssistant'),
  ),
  getCtiFeedUrl: jest.fn(() => '/mock/cti-feed'),
}));

// The apps OSD has registered; `wazuhAiAssistant` is absent when its plugin is disabled.
const mockRegisteredApps = (appIds: string[]) => {
  (getCore as jest.Mock).mockReturnValue({
    application: {
      applications$: new BehaviorSubject(
        new Map(appIds.map(id => [id, { id }])),
      ),
    },
  });
};

const openMenu = () => {
  render(<QuickAccessMenu />);
  fireEvent.click(screen.getByText('Quick access'));
};

describe('QuickAccessMenu', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRegisteredApps(['wazuhAiAssistant']);
  });

  it('keeps the groups hidden until the trigger is clicked', () => {
    render(<QuickAccessMenu />);
    expect(screen.getByText('Quick access')).toBeInTheDocument();
    expect(screen.queryByText('Endpoint security')).not.toBeInTheDocument();
  });

  it('shows all 5 category groups once opened', () => {
    openMenu();
    expect(screen.getByText('Endpoint security')).toBeInTheDocument();
    expect(screen.getByText('Threat intelligence')).toBeInTheDocument();
    expect(screen.getByText('Security operations')).toBeInTheDocument();
    expect(screen.getByText('Cloud security')).toBeInTheDocument();
    expect(screen.getByText('Ruleset management')).toBeInTheDocument();
  });

  it('links a Wazuh app to its module url', () => {
    openMenu();
    expect(screen.getByText('Malware Detection')).toBeInTheDocument();
    expect(getModuleUrl).toHaveBeenCalledWith('malware-detection');
  });

  // Same content types as the Ruleset management tiles on this page.
  it('links every Ruleset management content type', () => {
    openMenu();
    for (const label of [
      'Rules',
      'Decoders',
      'Detectors',
      'Integrations',
      'KVDBs',
      'Filters',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(getRulesUrl).toHaveBeenCalled();
    expect(getDecodersUrl).toHaveBeenCalled();
    expect(getDetectorsUrl).toHaveBeenCalled();
    expect(getIntegrationsUrl).toHaveBeenCalled();
    expect(getKvdbsUrl).toHaveBeenCalled();
    expect(getFiltersUrl).toHaveBeenCalled();
  });

  // The assistant is not in `Applications`, so it is a title-level shortcut
  // rather than one of the category groups.
  it('links the AI Assistant from the popover title', () => {
    openMenu();
    // `data-test-subj` is OSD's attribute, not testing-library's `data-testid`.
    const link = document.querySelector(
      '[data-test-subj="quick-access-ai-assistant-link"]',
    );
    expect(link).toHaveTextContent('AI Assistant');
    expect(link).toHaveAttribute('href', '/mock/wazuhAiAssistant');
    expect(link).toHaveStyle({ fontWeight: 'normal' });
    expect(getAiAssistantUrl).toHaveBeenCalled();
  });

  it('hides the AI Assistant shortcut when its app is not registered', () => {
    mockRegisteredApps([]);
    openMenu();
    expect(screen.getByText('Endpoint security')).toBeInTheDocument();
    expect(
      document.querySelector(
        '[data-test-subj="quick-access-ai-assistant-link"]',
      ),
    ).not.toBeInTheDocument();
    expect(getAiAssistantUrl).not.toHaveBeenCalled();
  });

  // The CTI feed app comes from wazuh-check-updates, not from `Applications`.
  it('links the CTI feed app from the Threat intelligence group', () => {
    openMenu();
    const group = document.querySelector(
      '[data-test-subj="quick-access-group-wz-category-threat-intelligence"]',
    );
    const link = screen.getByText('CTI Feed').closest('a');
    expect(group).toContainElement(link);
    expect(link).toHaveAttribute('href', '/mock/cti-feed');
    expect(getCtiFeedUrl).toHaveBeenCalled();
  });

  it('lists Case Management in the Security operations group, not in Threat intelligence', () => {
    openMenu();
    const link = screen.getByText('Case Management').closest('a');
    expect(
      document.querySelector(
        '[data-test-subj="quick-access-group-wz-category-security-operations"]',
      ),
    ).toContainElement(link);
    expect(
      document.querySelector(
        '[data-test-subj="quick-access-group-wz-category-threat-intelligence"]',
      ),
    ).not.toContainElement(link);
  });

  it('keeps the AI Assistant shortcut hidden until the trigger is clicked', () => {
    render(<QuickAccessMenu />);
    expect(screen.queryByText('AI Assistant')).not.toBeInTheDocument();
  });

  it('picks up every app the registry marks for the overview', () => {
    openMenu();
    // One per category, including the one an id allow-list would have to be
    // edited for (Case management, registered under Security operations).
    expect(screen.getByText('Configuration Assessment')).toBeInTheDocument();
    expect(screen.getByText('Case Management')).toBeInTheDocument();
    expect(screen.getByText('IT Hygiene')).toBeInTheDocument();
    expect(screen.getByText('Docker')).toBeInTheDocument();
  });

  it('leaves out apps and categories the registry does not mark for the overview', () => {
    openMenu();
    // `showInOverviewApp: false`, so neither the app nor its category shows.
    expect(screen.queryByText('Dev Tools')).not.toBeInTheDocument();
    expect(screen.queryByText('Summary')).not.toBeInTheDocument();
    expect(screen.queryByText('Agents management')).not.toBeInTheDocument();
    expect(screen.queryByText('Server management')).not.toBeInTheDocument();
  });
});
