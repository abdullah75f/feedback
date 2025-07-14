// import { useState, useRef } from 'react';
// import logo from '../../assets/Round Logo.png';

// export default function SignUp() {
//   const [showPassword, setShowPassword] = useState(false);
//   const passwordInputRef = useRef<HTMLInputElement>(null);
//   const [password, setPassword] = useState('');
//   return (
//     <div className="min-h-screen flex flex-col items-center justify-center bg-white px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
//       {/* Logo */}
//       <img
//         src={logo}
//         alt="round Logo"
//         className="w-20 h-20 sm:w-24 sm:h-24 lg:w-28 lg:h-28 mx-auto mb-4 sm:mb-6"
//       />
//       <h2 className="text-center text-gray-500 text-base sm:text-lg lg:text-xl font-normal mb-6 sm:mb-8 max-w-xs sm:max-w-sm">
//         Welcome to Feedback
//       </h2>
      
//       {/* Form Container */}
//       <div className="w-full max-w-sm sm:max-w-md lg:max-w-lg bg-white rounded-xl sm:rounded-2xl shadow-sm p-4 sm:p-6 lg:p-8">
//         <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold mb-4 sm:mb-6 text-left">Sign Up</h3>
        
//         {/* Google Button */}
//         <button className="w-full flex items-center justify-center gap-2 border border-gray-300 rounded-lg py-3 sm:py-3.5 mb-4 font-medium hover:bg-gray-50 transition-colors text-sm sm:text-base">
//           <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-4 h-4 sm:w-5 sm:h-5" />
//           Continue with Google
//         </button>
        
//         {/* Divider */}
//         <div className="flex items-center my-4 sm:my-6">
//           <div className="flex-1 h-px bg-gray-200" />
//           <span className="mx-3 sm:mx-4 text-gray-400 text-xs sm:text-sm">or</span>
//           <div className="flex-1 h-px bg-gray-200" />
//         </div>
        
//         {/* Form */}
//         <form className="space-y-3 sm:space-y-4">
//           <div>
//             <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
//               Username
//             </label>
//             <input
//               type="text"
//               placeholder="Enter your username"
//               className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
//             />
//           </div>
          
//           <div>
//             <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
//               Email
//             </label>
//             <input
//               type="email"
//               placeholder="Enter your email"
//               className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
//             />
//           </div>
          
//           <div>
//             <label className="block text-gray-700 text-xs sm:text-sm mb-1 sm:mb-2 font-medium">
//               Password
//             </label>
//             <div className="relative">
//               <input
//                 type={showPassword ? 'text' : 'password'}
//                 placeholder="Enter your password"
//                 className="w-full border border-gray-300 rounded-lg px-3 py-2.5 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent pr-10"
//                 value={password}
//                 onChange={e => setPassword(e.target.value)}
//                 required
//                 ref={passwordInputRef}
//               />
//               <button
//                 type="button"
//                 className="absolute right-3 top-1/2 -translate-y-1/2 text-black hover:text-black transition-colors"
//                 onClick={() => {
//                   const input = passwordInputRef.current;
//                   if (input) {
//                     const pos = input.selectionStart || 0;
//                     setShowPassword((v) => !v);
//                     setTimeout(() => {
//                       input.setSelectionRange(pos, pos);
//                     }, 0);
//                   } else {
//                     setShowPassword((v) => !v);
//                   }
//                 }}
//                 onMouseDown={e => e.preventDefault()}
//                 tabIndex={-1}
//               >
//                 {showPassword ? (
//                   // Provided SVG for visible eye
//                   <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
//                     <path d="M12.5 10C12.5 10.663 12.2366 11.2989 11.7678 11.7678C11.2989 12.2366 10.663 12.5 10 12.5C9.33696 12.5 8.70107 12.2366 8.23223 11.7678C7.76339 11.2989 7.5 10.663 7.5 10C7.5 9.33696 7.76339 8.70107 8.23223 8.23223C8.70107 7.76339 9.33696 7.5 10 7.5C10.663 7.5 11.2989 7.76339 11.7678 8.23223C12.2366 8.70107 12.5 9.33696 12.5 10Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
//                     <path d="M2.04785 9.99981C3.10952 6.619 6.26868 4.1665 9.99952 4.1665C13.7312 4.1665 16.8895 6.619 17.9512 9.99981C16.8895 13.3807 13.7312 15.8332 9.99952 15.8332C6.26868 15.8332 3.10952 13.3807 2.04785 9.99981Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
//                   </svg>
//                 ) : (
//                   // Provided SVG with a slash for hidden eye
//                   <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
//                     <path d="M12.5 10C12.5 10.663 12.2366 11.2989 11.7678 11.7678C11.2989 12.2366 10.663 12.5 10 12.5C9.33696 12.5 8.70107 12.2366 8.23223 11.7678C7.76339 11.2989 7.5 10.663 7.5 10C7.5 9.33696 7.76339 8.70107 8.23223 8.23223C8.70107 7.76339 9.33696 7.5 10 7.5C10.663 7.5 11.2989 7.76339 11.7678 8.23223C12.2366 8.70107 12.5 9.33696 12.5 10Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
//                     <path d="M2.04785 9.99981C3.10952 6.619 6.26868 4.1665 9.99952 4.1665C13.7312 4.1665 16.8895 6.619 17.9512 9.99981C16.8895 13.3807 13.7312 15.8332 9.99952 15.8332C6.26868 15.8332 3.10952 13.3807 2.04785 9.99981Z" stroke="black" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
//                     <line x1="4" y1="16" x2="16" y2="4" stroke="black" strokeWidth="2" strokeLinecap="round" />
//                   </svg>
//                 )}
//               </button>
//             </div>
//           </div>
          
//           <button
//             type="submit"
//             className="w-full bg-black text-white rounded-lg py-3 sm:py-3.5 font-semibold mt-2 sm:mt-4 hover:bg-gray-900 transition-colors text-sm sm:text-base"
//           >
//             Create Account
//           </button>
//         </form>
        
//         <p className="text-center text-gray-500 text-xs sm:text-sm mt-4 sm:mt-6">
//           Already have an account?{' '}
//           <a href="/signin" className="text-black font-semibold hover:underline">Sign in</a>
//         </p>
//       </div>
//     </div>
//   );
// } 