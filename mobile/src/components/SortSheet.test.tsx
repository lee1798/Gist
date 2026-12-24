import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SortSheet } from './SortSheet';
import { ThemeProvider } from '../theme';

// The sheet's slide animation is not what is tested here.
jest.mock('./SheetModal', () => ({ SheetModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => (visible ? <>{children}</> : null) }));

const show = async (props: Partial<React.ComponentProps<typeof SortSheet>> = {}) =>
  render(<ThemeProvider><SortSheet visible value="recent" onChange={jest.fn()} onClose={jest.fn()} {...props} /></ThemeProvider>);

it('lists the four sorts with the current one selected', async () => {
  await show({ value: 'author' });
  for (const l of ['Last read', 'Title', 'Author', 'Progress']) expect(screen.getByLabelText(l)).toBeTruthy();
  expect(screen.getByLabelText('Author').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByLabelText('Title').props.accessibilityState).toMatchObject({ selected: false });
});

it('reports the chosen sort', async () => {
  const onChange = jest.fn();
  await show({ onChange });
  await fireEvent.press(screen.getByLabelText('Progress'));
  expect(onChange).toHaveBeenCalledWith('progress');
});

it('shows nothing when closed', async () => {
  await show({ visible: false });
  expect(screen.queryByText('Sort by')).toBeNull();
});
