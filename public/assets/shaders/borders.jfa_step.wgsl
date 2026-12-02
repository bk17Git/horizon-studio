struct StepParams_std140_0
{
    @align(16) stepSize_0 : i32,
};

struct EntryPointParams_std140_0
{
    @align(16) params_0 : StepParams_std140_0,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_src_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_dst_0 : texture_storage_2d<rgba32float, write>;

@compute
@workgroup_size(16, 16, 1)
fn jfa_step(@builtin(global_invocation_id) gid_0 : vec3<u32>)
{
    var gid_1 : vec2<u32> = gid_0.xy;
    var uw_0 : u32;
    var uh_0 : u32;
    {var dim = textureDimensions((entryPointParams_src_0));((uw_0)) = dim.x;((uh_0)) = dim.y;};
    var w_0 : i32 = i32(uw_0);
    var h_0 : i32 = i32(uh_0);
    var _S1 : bool;
    if(i32(gid_1.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = i32(gid_1.y) >= h_0;
    }
    if(_S1)
    {
        return;
    }
    var _S2 : vec2<f32> = vec2<f32>(gid_1);
    var bestOutDist_0 : f32 = 10000.0f;
    var bestInDist_0 : f32 = 10000.0f;
    var bestOut_0 : vec2<f32> = vec2<f32>(-1.0f, -1.0f);
    var bestIn_0 : vec2<f32> = vec2<f32>(-1.0f, -1.0f);
    var dy_0 : i32 = i32(-1);
    for(;;)
    {
        if(dy_0 <= i32(1))
        {
        }
        else
        {
            break;
        }
        var bestOutDist_1 : f32 = bestOutDist_0;
        var bestInDist_1 : f32 = bestInDist_0;
        var bestOut_1 : vec2<f32> = bestOut_0;
        var bestIn_1 : vec2<f32> = bestIn_0;
        var dx_0 : i32 = i32(-1);
        for(;;)
        {
            if(dx_0 <= i32(1))
            {
            }
            else
            {
                break;
            }
            var sp_0 : vec2<i32> = vec2<i32>(gid_1) + vec2<i32>(dx_0, dy_0) * vec2<i32>(entryPointParams_0.params_0.stepSize_0);
            var _S3 : i32 = sp_0.x;
            if(_S3 < i32(0))
            {
                _S1 = true;
            }
            else
            {
                _S1 = _S3 >= w_0;
            }
            var _S4 : bool;
            if(_S1)
            {
                _S4 = true;
            }
            else
            {
                _S4 = (sp_0.y) < i32(0);
            }
            var _S5 : bool;
            if(_S4)
            {
                _S5 = true;
            }
            else
            {
                _S5 = (sp_0.y) >= h_0;
            }
            var bestOutDist_2 : f32;
            var bestInDist_2 : f32;
            var bestOut_2 : vec2<f32>;
            var bestIn_2 : vec2<f32>;
            if(_S5)
            {
                bestOutDist_2 = bestOutDist_1;
                bestInDist_2 = bestInDist_1;
                bestOut_2 = bestOut_1;
                bestIn_2 = bestIn_1;
                var dx_1 : i32 = dx_0 + i32(1);
                bestOutDist_1 = bestOutDist_2;
                bestInDist_1 = bestInDist_2;
                bestOut_1 = bestOut_2;
                bestIn_1 = bestIn_2;
                dx_0 = dx_1;
                continue;
            }
            var _S6 : vec3<i32> = vec3<i32>(vec3<u32>(vec2<u32>(sp_0), u32(0)));
            var _S7 : vec4<f32> = (textureLoad((entryPointParams_src_0), ((_S6)).xy, ((_S6)).z));
            if((_S7.x) >= 0.0f)
            {
                var _S8 : vec2<f32> = _S7.xy;
                var d_0 : f32 = distance(_S2, _S8);
                if(d_0 < bestOutDist_1)
                {
                    bestOutDist_2 = d_0;
                    bestOut_2 = _S8;
                }
                else
                {
                    bestOutDist_2 = bestOutDist_1;
                    bestOut_2 = bestOut_1;
                }
            }
            else
            {
                bestOutDist_2 = bestOutDist_1;
                bestOut_2 = bestOut_1;
            }
            if((_S7.z) >= 0.0f)
            {
                var _S9 : vec2<f32> = _S7.zw;
                var d_1 : f32 = distance(_S2, _S9);
                if(d_1 < bestInDist_1)
                {
                    bestInDist_2 = d_1;
                    bestIn_2 = _S9;
                }
                else
                {
                    bestInDist_2 = bestInDist_1;
                    bestIn_2 = bestIn_1;
                }
            }
            else
            {
                bestInDist_2 = bestInDist_1;
                bestIn_2 = bestIn_1;
            }
            var dx_1 : i32 = dx_0 + i32(1);
            bestOutDist_1 = bestOutDist_2;
            bestInDist_1 = bestInDist_2;
            bestOut_1 = bestOut_2;
            bestIn_1 = bestIn_2;
            dx_0 = dx_1;
        }
        var dy_1 : i32 = dy_0 + i32(1);
        bestOutDist_0 = bestOutDist_1;
        bestInDist_0 = bestInDist_1;
        bestOut_0 = bestOut_1;
        bestIn_0 = bestIn_1;
        dy_0 = dy_1;
    }
    textureStore((entryPointParams_dst_0), (gid_1), (vec4<f32>(bestOut_0, bestIn_0)));
    return;
}

