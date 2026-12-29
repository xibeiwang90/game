const valid = /^[A-Za-z0-9_-]{32}$/

// Only the fragment holds the invitation. Page loads, previews and Referer
// headers never need to pass the secret to a server.
export function inviteUrl(code, origin = location.origin) {
  if (typeof code !== 'string' || !valid.test(code)) throw new Error('邀请链接不完整，请重新生成')
  return new URL('/?panel=friends#invite=' + code, origin).href
}

// null means an ordinary visit, '' means a damaged invitation.
export function takeInvite() {
  if (!location.hash.startsWith('#invite=')) return null
  const code = location.hash.slice(8)
  history.replaceState(history.state, '', location.pathname + location.search)
  return valid.test(code) ? code : ''
}

// Login rebuilds the game from the account save. Reattach the fragment for
// this one reload only. No local storage and no pending invite in another tab.
export function reloadInvite(code) {
  history.replaceState(null, '', inviteUrl(code))
  location.reload()
}
