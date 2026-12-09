import mongoose from "mongoose";


const userSchema = new mongoose.Schema({
    name: {type: String, required: true},
   email: {type: String, required: true, unique:true},
   password: {type: String, required: true},
   veryfyOtp: {type:String,default: ''},
   veryfyOtpExpiredAt: {type:Number,default: 0},
   isVerified: {type:Boolean,default: false},
   resetOtp: {type: String, default:''},
   resetOtpExpiredAt: {type: Number, default:0},


})

const userModel =mongoose.models.user || mongoose.model('user', userSchema)

export default userModel