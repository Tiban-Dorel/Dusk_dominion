import '@fontsource/im-fell-english/400.css';
import { mount } from 'svelte';
import './app.css';
import Shell from './ui/Shell.svelte';

mount(Shell, { target: document.getElementById('app')! });
