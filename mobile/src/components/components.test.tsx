import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Button } from './Button';
import { SegmentedControl } from './SegmentedControl';
import { TextField } from './TextField';
import { ThemeProvider } from '../theme';

const wrap = async (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

it('Button calls onPress when tapped', async () => {
  const onPress = jest.fn();
  await wrap(<Button label="Save word" onPress={onPress} />);
  await fireEvent.press(screen.getByText('Save word'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('SegmentedControl reports the chosen option', async () => {
  const onChange = jest.fn();
  await wrap(<SegmentedControl label="Page turn" value="pages" onChange={onChange} options={[{ value: 'pages', label: 'Pages' }, { value: 'scroll', label: 'Scroll' }]} />);
  await fireEvent.press(screen.getByText('Scroll'));
  expect(onChange).toHaveBeenCalledWith('scroll');
});

it('TextField shows its error and passes typing on', async () => {
  const onChangeText = jest.fn();
  await wrap(<TextField label="Email" value="" onChangeText={onChangeText} error="Enter a valid email." />);
  expect(screen.getByText('Enter a valid email.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@b.com');
  expect(onChangeText).toHaveBeenCalledWith('a@b.com');
});

it('Button ignores taps while disabled', async () => {
  const onPress = jest.fn();
  await wrap(<Button label="Back up now" onPress={onPress} disabled />);
  await fireEvent.press(screen.getByText('Back up now'));
  expect(onPress).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Back up now').props.accessibilityState).toMatchObject({ disabled: true });
});
