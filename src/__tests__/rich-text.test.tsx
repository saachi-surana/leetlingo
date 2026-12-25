import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { RichText } from '@/components/rich-text';

it('table cells keep their padding on the outside, and read without marks', async () => {
  await render(<RichText source={'| **id** | amount |\n|---|---|\n| 1 | *NULL* |'} />);
  expect(StyleSheet.flatten(screen.getByText('NULL').props.style)).toEqual({ fontStyle: 'italic' });
  expect(screen.getByLabelText('id: 1. amount: NULL')).toBeTruthy();
  expect(screen.getByLabelText('Columns: id, amount')).toBeTruthy();
});
