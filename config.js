// Public identifiers of the web app, not secrets. Access is decided by the rules in
// Firebase/firestore.rules. Until the account is released, it works on localhost only.
window.undaConfig=location.hostname==='localhost'?{
 apiKey:'AIzaSyBJsJbIB8f9U8zOTa2CWyrTYvRyP_YCXRU',
 authDomain:'unda-music.firebaseapp.com',
 projectId:'unda-music',
 appId:'1:708633811410:web:ec7459f90e57ea5a19500b',
 providers:['google']
}:null
