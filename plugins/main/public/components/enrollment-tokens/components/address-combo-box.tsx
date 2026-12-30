/*
 * Wazuh app - Address input suggesting the listener certificate names
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import React, { useEffect, useRef, useState } from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiBadge,
  EuiComboBox,
  EuiComboBoxOptionOption,
  EuiFlexGroup,
  EuiFlexItem,
  EuiHighlight,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { getListenerCertificateNames } from '../../../services/enrollment-tokens';

interface AddressComboBoxProps {
  value: string;
  /* Called the way a text input is, so the form reads `event.target.value`. */
  onChange: (event: { target: { value: string } }) => void;
  isInvalid?: boolean;
  placeholder?: string;
  fullWidth?: boolean;
  /* Shows the address without letting it be changed, nor offering the
  patterns to fill it with. */
  disabled?: boolean;
  /* Called with the names once they are known, `[]` when they cannot be
  loaded or a manager node did not answer, so the parent can compare the
  address against them. */
  onNamesLoaded?: (names: string[]) => void;
  /* Shown under the input, before the wildcard patterns. */
  help?: React.ReactNode;
  'data-test-subj'?: string;
}

/* An agent on another host cannot reach the manager through these, so they are
not suggested. Typed, they are still accepted: the certificate holds them and an
agent on the manager host can use them. */
export const isLoopbackAddress = (name: string) =>
  /^(localhost(\.localdomain)?|127(\.\d{1,3}){3}|(0{0,4}:){1,7}0{0,3}1|::ffff:127(\.\d{1,3}){3})$/i.test(
    name
      .trim()
      .replace(/^\[(.*)\]$/, '$1')
      .replace(/\.$/, ''),
  );

/* An IPv4 address, or anything with a colon: no DNS name holds one. */
const isIpAddress = (name: string) =>
  /^(\d{1,3}\.){3}\d{1,3}$/.test(name) || name.includes(':');

const getAddressKind = (name: string) =>
  isIpAddress(name)
    ? i18n.translate('wazuh.enrollmentTokens.addressComboBox.kind.ipAddress', {
        defaultMessage: 'IP address',
      })
    : i18n.translate('wazuh.enrollmentTokens.addressComboBox.kind.dnsName', {
        defaultMessage: 'DNS name',
      });

/* Without suggestions the input still takes any typed address. */
const useListenerCertificateNames = () => {
  const [names, setNames] = useState<string[]>([]);
  /* False when a manager node did not answer: the names are then not all the
  manager accepts. */
  const [isComplete, setIsComplete] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    getListenerCertificateNames(() => isMounted && setIsComplete(false))
      .then(found => isMounted && setNames(found))
      .catch(() => isMounted && setNames([]))
      .finally(() => isMounted && setIsLoading(false));

    return () => {
      isMounted = false;
    };
  }, []);

  return { names, isComplete, isLoading };
};

export const AddressComboBox = ({
  value,
  onChange,
  isInvalid,
  placeholder,
  fullWidth = true,
  disabled = false,
  onNamesLoaded,
  help,
  'data-test-subj': dataTestSubj = 'enrollmentTokenAddress',
}: AddressComboBoxProps) => {
  const { names, isComplete, isLoading } = useListenerCertificateNames();
  const loopbackNames = names.filter(isLoopbackAddress);

  /* A partial list is still suggested, but it is not reported: an address
  missing from it may be in the certificate of the node that did not answer,
  so the parent must not take it as refused. */
  useEffect(() => {
    if (!isLoading) {
      onNamesLoaded?.(isComplete ? names : []);
    }
  }, [isLoading, isComplete, names, onNamesLoaded]);

  const comboBoxRef = useRef<EuiComboBox<string>>(null);

  const setValue = (address: string) =>
    onChange({ target: { value: address } });

  /* The wildcard names are not options (an agent cannot connect to one as it
  is), so each is offered as a pattern: choosing it leaves `.example.com` in
  the search box with the cursor in front, ready for the missing name. The
  search box is not controlled, hence the call on the combo box itself. */
  const wildcardNames = names.filter(name => name.startsWith('*.'));
  const fillPattern = (pattern: string) => {
    /* `onSearchChange` and `searchInputRefInstance` are members of the combo
    box instance that its typings do not declare. */
    const comboBox = comboBoxRef.current as unknown as {
      onSearchChange?: (searchValue: string) => void;
      searchInputRefInstance?: HTMLInputElement | null;
    } | null;

    setValue('');
    comboBox?.onSearchChange?.(pattern.slice(1));
    setTimeout(() => {
      const input = comboBox?.searchInputRefInstance;

      input?.focus();
      input?.setSelectionRange?.(0, 0);
    }, 0);
  };

  return (
    <>
      <EuiComboBox
        ref={comboBoxRef}
        fullWidth={fullWidth}
        placeholder={placeholder}
        singleSelection={{ asPlainText: true }}
        options={names
          .filter(name => !name.includes('*') && !isLoopbackAddress(name))
          .map(name => ({ label: name }))}
        renderOption={(
          option: EuiComboBoxOptionOption,
          searchValue: string,
        ) => (
          <EuiFlexGroup
            gutterSize='s'
            justifyContent='spaceBetween'
            responsive={false}
          >
            <EuiFlexItem grow={false}>
              <EuiHighlight search={searchValue}>{option.label}</EuiHighlight>
            </EuiFlexItem>
            <EuiFlexItem grow={false}>
              <EuiText size='xs' color='subdued'>
                {getAddressKind(option.label)}
              </EuiText>
            </EuiFlexItem>
          </EuiFlexGroup>
        )}
        selectedOptions={value ? [{ label: value }] : []}
        onChange={(selected: EuiComboBoxOptionOption[]) =>
          setValue(selected[0]?.label ?? '')
        }
        onCreateOption={(searchValue: string) => setValue(searchValue.trim())}
        isLoading={isLoading}
        isInvalid={isInvalid}
        isDisabled={disabled}
        data-test-subj={dataTestSubj}
      />
      {help}
      {!disabled && loopbackNames.length > 0 && (
        <EuiText size='xs' color='subdued' data-test-subj='addressLoopbackHelp'>
          {i18n.translate(
            'wazuh.enrollmentTokens.addressComboBox.loopbackHelp',
            {
              defaultMessage:
                'The loopback names in the certificate ({names}) are not listed: they only work for an agent installed on the manager host.',
              values: { names: loopbackNames.join(', ') },
            },
          )}
        </EuiText>
      )}
      {!disabled && wildcardNames.length > 0 && (
        <>
          <EuiSpacer size='s' />
          <EuiText
            size='xs'
            color='subdued'
            data-test-subj='addressWildcardPatternsHelp'
          >
            {i18n.translate(
              'wazuh.enrollmentTokens.addressComboBox.wildcardPatterns.label',
              {
                defaultMessage:
                  'Also accepted: any name matching these patterns. Replace the * with the missing part of the name. The manager must be reachable from the agents at that address.',
              },
            )}
          </EuiText>
          <EuiSpacer size='xs' />
          <EuiFlexGroup
            gutterSize='s'
            alignItems='center'
            responsive={false}
            wrap
            data-test-subj='addressWildcardPatterns'
          >
            {wildcardNames.map(pattern => (
              <EuiFlexItem key={pattern} grow={false}>
                <EuiBadge
                  color='primary'
                  type='button'
                  onClick={() => fillPattern(pattern)}
                  onClickAriaLabel={i18n.translate(
                    'wazuh.enrollmentTokens.addressComboBox.wildcardPatterns.useAriaLabel',
                    {
                      defaultMessage: 'Use the {pattern} pattern',
                      values: { pattern },
                    },
                  )}
                  data-test-subj='addressWildcardPattern'
                >
                  {pattern}
                </EuiBadge>
              </EuiFlexItem>
            ))}
          </EuiFlexGroup>
        </>
      )}
    </>
  );
};
