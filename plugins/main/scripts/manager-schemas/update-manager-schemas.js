#!/usr/bin/env node

/**
 * Script to download the JSON schemas of the manager
 *
 * Usage:
 *   node update-manager-schemas.js --branch=<branch-name>
 */

const fs = require('fs');
const path = require('path');
const { fetchWithRetry } = require('../lib/fetch-with-retry');

const MANAGER_REPOSITORY_URL = 'https://raw.githubusercontent.com/wazuh/wazuh';
const SCHEMAS_DIRECTORY = path.join(__dirname, '../../common/schemas');

// Name of the generated file -> path of the schema in the manager repository
const SCHEMA_SOURCES = {
  'wazuh-manager.schema.json':
    'src/shared_modules/manager_config/schema/wazuh-manager.schema.json',
};

async function fetchSchema(url) {
  console.log(`Downloading: ${url}`);
  const content = await fetchWithRetry(url);
  try {
    JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to parse the schema of ${url}: ${error.message}`);
  }
  return content;
}

/**
 * Downloads the schemas. Nothing is written unless all of them are downloaded,
 * so a failure doesn't leave files of different references.
 */
async function updateManagerSchemas(branch, destination = SCHEMAS_DIRECTORY) {
  const schemas = await Promise.all(
    Object.entries(SCHEMA_SOURCES).map(async ([fileName, sourcePath]) => [
      path.join(destination, fileName),
      await fetchSchema(`${MANAGER_REPOSITORY_URL}/${branch}/${sourcePath}`),
    ]),
  );

  fs.mkdirSync(destination, { recursive: true });
  for (const [location, content] of schemas) {
    fs.writeFileSync(location, content);
    console.log(`✅ Schema written to ${location}`);
  }
}

// Run if called directly
if (require.main === module) {
  const branch = process.argv[2]?.match(/^--branch=(.+)$/)?.[1];

  if (!branch) {
    console.error('Usage: node update-manager-schemas.js --branch=<branch>');
    process.exit(1);
  }

  updateManagerSchemas(branch).catch(error => {
    console.error(`❌ Error updating the manager schemas: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { updateManagerSchemas };
