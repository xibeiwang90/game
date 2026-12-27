import { loadAccount } from './profile.js'
// Resolve the saved identity before choosing a world, character or checkpoint.
loadAccount().then(() => import('./main.js'))
