import './styles.css';
import { GeoForgeController } from './app/controller.ts';

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) throw new Error('GeoForge app root is missing.');
new GeoForgeController(root);
