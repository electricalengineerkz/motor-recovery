// Переключения заданы в миллисекундах, шаг интегрирования dt — в секундах.
#include <cmath>
#include <iostream>
#include <iomanip>
#include <algorithm>
#include <cassert>
using namespace std;
struct State {double a,b; State operator+(State t) const{return {a+t.a,b+t.b};}
 State operator*(double x)const{return {a*x,b*x};}};
struct Imp {double g,m,k;};
Imp motor(double w){
 // Параллельно соединяем ветви ротора и намагничивания, затем добавляем сопротивление статора.
 double s=1-w,r=.022,u=.09*s,v=u+3*s,n=r*r+v*v;
 double re=3*r*(v-u)/n,im=3*(r*r+u*v)/n;
 double y=1/((re+.025)*(re+.025)+(im+.09)*(im+.09));
 return {(re+.025)*y,-(im+.09)*y,re*y};
}
double X,H,dt;
State slope(State w,double e,bool on){
 auto a=motor(w.a),b=on?motor(w.b):Imp{0,0,0};
 double g=a.g+b.g,m=a.m+b.m;
 double re=1+X*(g/4-m),im=X*(g+m/4),V=e*e/(re*re+im*im);
 return {(V*a.k-.76)/.9,(V*b.k-.85*w.b*w.b)/(2*H)};
}
State moveFor(State y,int ms,double e,bool on){
 int n=lround(ms/(1000*dt));assert(ms>=0&&abs(n*dt-ms*.001)<1e-11);
 for(int i=0;i<n;i++){
  auto k=slope(y,e,on);
  auto l=slope(y+k*(dt/2),e,on);
  auto m=slope(y+l*(dt/2),e,on);
  auto p=slope(y+m*dt,e,on);
  y=y+(k+l*2+m*2+p)*(dt/6);
  y.a=max(0.,y.a);y.b=max(0.,y.b);
 }
 return y;
}
int main(int argc,char**argv){
 int div=argc==2?stoi(argv[1]):1;assert(div==1||div==2);
 dt=.001/div;
 cout<<setprecision(14)<<"X,d_ms,source_level,g_ms,H_B_s,T_ms,B_pre";
 for(int j=0;j<=11;j++)cout<<",min_"<<(j==11?"D":to_string(j));
 cout<<"\n";
 for(int x=70;x<=86;x+=4){
 X=x*.001;H=.24;
 auto init=moveFor({.98,.98},3000,1,true);
 auto q=slope(init,1,true);assert(abs(q.a)+abs(q.b)<1e-10);
 for(int d:{140,180,220})for(double e:{.3,.4,.5})for(int g=40;g<=1200;g+=40)
 for(int h=160;h<=480;h+=80){
  H=h*.001; int T=2*d+g+80;
  double bc=init.b/(1+.85*init.b*T*.001/(2*H));
  cout<<X<<','<<d<<','<<e<<','<<g<<','<<H<<','<<T<<','<<bc;
  // Варианты от 0 до 10 сдвигают длинный провал. Вариант 11 задаёт два коротких провала с тем же моментом включения Б.
  for(int j=0;j<=11;j++){
   State z=init;int t=0;
   auto off=[&](int ms,double level){if(ms)z=moveFor(z,ms,level,false);t+=ms;};
   if(j==11){off(d,e);off(g,1);off(d,e);off(80,1);}
   else{int start=j*g/10;off(start,1);off(2*d,e);off(g-start+80,1);}
   assert(t==T&&abs(z.b-bc)<1e-10);
   z=moveFor(z,1000,1,true);
   assert(isfinite(z.a)&&isfinite(z.b));cout<<','<<min(z.a,z.b);
  }cout<<'\n';
 }
 }
}
