import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SettingsSheet } from './SettingsSheet';
import { defaultSettings } from './readerSettings';
import { ThemeProvider } from '../theme';

jest.mock('../components/BottomSheet', () => ({ BottomSheet: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

const show = async (settings = defaultSettings, onChange = jest.fn()) => {
  await render(<ThemeProvider><SettingsSheet settings={settings} onChange={onChange} onOpenFonts={jest.fn()} /></ThemeProvider>);
  return onChange;
};

it('offers Slide, Fade and None in Pages mode, with the current one selected', async () => {
  await show({ ...defaultSettings, pageAnimation: 'slide' });
  expect(screen.getByLabelText('Page animation')).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Slide' }).props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByRole('radio', { name: 'Fade' }).props.accessibilityState).toMatchObject({ selected: false });
  expect(screen.getByRole('radio', { name: 'None' })).toBeTruthy();
});

it('changes the animation', async () => {
  const onChange = await show();
  await fireEvent.press(screen.getByRole('radio', { name: 'None' }));
  expect(onChange).toHaveBeenCalledWith({ pageAnimation: 'none' });
});

it('hides the animation choice in Scroll mode, where nothing is turned', async () => {
  await show({ ...defaultSettings, pageTurn: 'scroll' });
  expect(screen.queryByLabelText('Page animation')).toBeNull();
  expect(screen.queryByRole('radio', { name: 'Slide' })).toBeNull();
});

it('turns the clock and battery line on and off', async () => {
  const onChange = await show();
  expect(screen.getByRole('radio', { name: 'Off' }).props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(screen.getByRole('radio', { name: 'On' }));
  expect(onChange).toHaveBeenCalledWith({ statusLine: true });
});

it('shows the line as on when it is on, and can turn it off', async () => {
  const onChange = await show({ ...defaultSettings, statusLine: true });
  expect(screen.getByRole('radio', { name: 'On' }).props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(screen.getByRole('radio', { name: 'Off' }));
  expect(onChange).toHaveBeenCalledWith({ statusLine: false });
});
