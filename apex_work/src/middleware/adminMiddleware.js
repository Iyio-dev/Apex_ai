import AppError from '../utils/AppError.js';
// Data engine access is more sensitive than syllabus editing.
export default function adminMiddleware(req,res,next){
 if(req.user?.role!=='admin')return next(new AppError('Administrator access required',403));
 next();
}
