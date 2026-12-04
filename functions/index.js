const { onRequest } = require('firebase-functions/v2/https');
const { defineString } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { createBlogHandler } = require('./handler');
initializeApp();
const ownerEmail=defineString('BLOG_OWNER_EMAIL',{description:'Verified Google email of the blog owner'});
exports.blog=onRequest({region:'asia-northeast3',maxInstances:3},createBlogHandler({
  auth:getAuth(),db:getFirestore(),ownerEmail:()=>ownerEmail.value(),
  isEmulator:process.env.FUNCTIONS_EMULATOR==='true'
}));
