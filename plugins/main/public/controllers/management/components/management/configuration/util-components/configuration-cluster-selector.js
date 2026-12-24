/*
 * Wazuh app - React component for cluster node selector.
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import React, { Component } from 'react';
import PropTypes from 'prop-types';
import { i18n } from '@osd/i18n';

import { EuiSelect } from '@elastic/eui';

import { updateClusterNodeSelected } from '../../../../../../redux/actions/configurationActions';

import { connect } from 'react-redux';

class WzConfigurationClusterSelect extends Component {
  constructor(props) {
    super(props);
  }
  onChange = e => {
    const node = e.target.value;
    this.props.confirmLeave(() => this.props.updateClusterNodeSelected(node));
  };
  render() {
    const options = this.props.clusterNodes.map(clusterNode => ({
      value: clusterNode.name,
      text: i18n.translate('wazuh.configuration.clusterSelector.nodeOption', {
        defaultMessage: '{nodeName} ({nodeType})',
        values: { nodeName: clusterNode.name, nodeType: clusterNode.type },
      }),
    }));
    return (
      <EuiSelect
        id='selectConfigurationClusterNode'
        options={options}
        value={this.props.clusterNodeSelected}
        onChange={this.onChange}
        aria-label={i18n.translate(
          'wazuh.configuration.clusterSelector.ariaLabel',
          { defaultMessage: 'Select Configuration Cluster Node' },
        )}
        fullWidth={true}
      />
    );
  }
}

WzConfigurationClusterSelect.propTypes = {
  /** Runs the change of node, now or once the user agrees to it. */
  confirmLeave: PropTypes.func,
  updateClusterNodeSelected: PropTypes.func.isRequired,
};

WzConfigurationClusterSelect.defaultProps = {
  confirmLeave: proceed => proceed(),
};

const mapStateToProps = state => ({
  clusterNodes: state.configurationReducers.clusterNodes,
  clusterNodeSelected: state.configurationReducers.clusterNodeSelected,
});

const mapDispatchToProps = dispatch => ({
  updateClusterNodeSelected: clusterNodeSelected =>
    dispatch(updateClusterNodeSelected(clusterNodeSelected)),
});

export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(WzConfigurationClusterSelect);
