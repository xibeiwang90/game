import './display.js'
import { account, loadAccount } from './profile.js'
import { takeInvite } from './invite-code.js'

account.inviteCode = takeInvite()
// Resolve the saved identity before choosing a world, character or checkpoint.
loadAccount().then(() => import('./main.js'))
