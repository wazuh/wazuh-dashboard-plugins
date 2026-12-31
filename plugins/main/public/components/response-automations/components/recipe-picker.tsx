import React from 'react';
import {
  EuiBadge,
  EuiCard,
  EuiFlexGrid,
  EuiFlexItem,
  EuiIcon,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { RECIPES, type Recipe } from '../utils/recipes';

interface RecipePickerProps {
  selectedId?: string;
  onSelect: (recipe: Recipe) => void;
}

export const RecipePicker = ({ selectedId, onSelect }: RecipePickerProps) => (
  <EuiFlexGrid
    gutterSize='s'
    className='responseAutomations__recipes'
    data-test-subj='responseAutomationsRecipes'
  >
    {RECIPES.map(recipe => (
      <EuiFlexItem key={recipe.id}>
        <EuiCard
          layout='horizontal'
          paddingSize='s'
          titleSize='xs'
          titleElement='h3'
          icon={<EuiIcon type={recipe.icon} size='l' color='primary' />}
          title={recipe.title}
          description={
            <>
              {recipe.description}
              {recipe.needsScript ? (
                <div>
                  <EuiBadge color='hollow'>
                    {i18n.translate(
                      'wazuh.responseAutomations.recipePicker.needsScript',
                      { defaultMessage: 'Needs your own script' },
                    )}
                  </EuiBadge>
                </div>
              ) : null}
            </>
          }
          onClick={() => onSelect(recipe)}
          className={
            recipe.id === selectedId
              ? 'responseAutomations__recipe--selected'
              : undefined
          }
          aria-pressed={recipe.id === selectedId}
          data-test-subj={`responseAutomationsRecipe-${recipe.id}`}
        />
      </EuiFlexItem>
    ))}
  </EuiFlexGrid>
);
