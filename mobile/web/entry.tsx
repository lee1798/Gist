import React from 'react';
import { AppRegistry } from 'react-native';
import App from '../App';

const hash = window.location.hash;
const status = hash === '#offline' ? 'offline' : hash === '#syncfailed' ? 'failed' : undefined;
const Root = () => <App initialSyncStatus={status} />;
AppRegistry.registerComponent('Root', () => Root);
AppRegistry.runApplication('Root', { rootTag: document.getElementById('root') });
