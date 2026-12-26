// Public identifiers of the web app, not secrets. Access is decided by the rules in
// Firebase/firestore.rules.
window.undaConfig={
 apiKey:'AIzaSyBJsJbIB8f9U8zOTa2CWyrTYvRyP_YCXRU',
 authDomain:'unda-music.firebaseapp.com',
 projectId:'unda-music',
 appId:'1:708633811410:web:ec7459f90e57ea5a19500b',
 providers:['google'],
 // Public identifiers too; empty until the apps exist. Setup: Ghid.txt, „Muzică din cloud”.
 dropbox:{key:''},drive:{client:'',key:'',renew:'',project:'708633811410'}
}
// Music from the cloud is offered only once a service is set up here.
window.cloudOffered=()=>{const c=window.undaConfig||{};return !!(c.dropbox?.key||c.drive?.client&&c.drive?.key)}
window.cloudNames=()=>{const c=window.undaConfig||{},l=[];if(c.dropbox?.key)l.push('Dropbox');if(c.drive?.client&&c.drive?.key)l.push('Google Drive');return l.join(' și ')||'Dropbox și Google Drive'}
